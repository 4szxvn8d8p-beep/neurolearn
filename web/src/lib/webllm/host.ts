/**
 * Browser model host (client only). One tab per browser loads the WebLLM engine in a
 * Web Worker and executes the jobs the server hands out over /api/ai/bridge. The
 * server builds every prompt and validates every reply; this module only runs the
 * model. The weights are downloaded once (after the learner agreed) and then come
 * from the browser cache.
 */
import type { MLCEngineInterface } from "@mlc-ai/web-llm";
import { BROWSER_MODEL, BROWSER_MODEL_SIZE_GB, pickBrowserModel, type BrowserModelId } from "./model";

export { BROWSER_MODEL_SIZE_GB } from "./model";

export type HostPhase = "off" | "checking" | "unsupported" | "needs_download" | "loading" | "ready" | "error" | "standby";

export type HostState = {
  phase: HostPhase;
  /** 0–1 while loading */
  progress: number;
  /** what happens while loading */
  stage: LoadStage | null;
  /** model variant that fits this device */
  model: BrowserModelId;
  /** technical message of the last failure, shown to help with support */
  error: string | null;
  /** likely cause of the last failure, for a helpful message */
  errorKind: ErrorKind | null;
};

export type LoadStage = "download" | "cache" | "gpu";

export type ErrorKind = "storage" | "gpu" | "network" | "other";

type Job = { id: string; messages: Array<{ role: "system" | "user" | "assistant"; content: string }>; jsonSchema: Record<string, unknown> };

let state: HostState = { phase: "off", progress: 0, stage: null, model: BROWSER_MODEL, error: null, errorKind: null };
const listeners = new Set<() => void>();

function set(patch: Partial<HostState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
  kick();
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export const getState = () => state;
const SERVER_STATE: HostState = { phase: "off", progress: 0, stage: null, model: BROWSER_MODEL, error: null, errorKind: null };
export const getServerState = () => SERVER_STATE;

let running = false;
let releaseLock: (() => void) | null = null;
let engine: MLCEngineInterface | null = null;
let worker: Worker | null = null;
let wakeUp: (() => void) | null = null;
let pollAbort: AbortController | null = null;

/** Ends a pause between polls early (state change). */
function kick() {
  wakeUp?.();
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    const t = setTimeout(done, ms);
    function done() {
      clearTimeout(t);
      wakeUp = null;
      resolve();
    }
    wakeUp = done;
  });
}

function engineState(): "needs_download" | "loading" | "ready" | "unsupported" | "error" {
  switch (state.phase) {
    case "ready":
      return "ready";
    case "loading":
    case "checking":
      return "loading";
    case "unsupported":
      return "unsupported";
    case "error":
      return "error";
    default:
      return "needs_download";
  }
}

async function post(url: string, body: unknown, signal?: AbortSignal) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  if (!res.ok) throw new Error(`http_${res.status}`);
  return res.json();
}

/** JSON schema for the grammar engine: drop meta keys it does not need. */
function cleanSchema(schema: Record<string, unknown>) {
  const { $schema: _ignored, ...rest } = schema;
  void _ignored;
  return JSON.stringify(rest);
}

async function runJob(job: Job) {
  if (!engine) {
    await post("/api/ai/bridge/result", { id: job.id, error: "offline" });
    return;
  }
  try {
    const reply = await engine.chat.completions.create({
      messages: job.messages,
      temperature: 0,
      max_tokens: 1200,
      response_format: { type: "json_object", schema: cleanSchema(job.jsonSchema) },
    });
    const content = reply.choices[0]?.message?.content ?? "";
    await post("/api/ai/bridge/result", { id: job.id, content });
  } catch (e) {
    const message = describe(e);
    const lost = isEngineLost(message);
    await post("/api/ai/bridge/result", { id: job.id, error: lost ? "offline" : "invalid_output" }).catch(() => {});
    // the GPU took the model away (sleep, driver reset, too little memory): say so instead of failing every question
    if (lost) {
      dropEngine();
      set({ phase: "error", progress: 0, stage: null, error: message, errorKind: "gpu" });
    }
  }
}

async function loop() {
  while (running) {
    try {
      pollAbort = new AbortController();
      const r = (await post("/api/ai/bridge", { state: engineState(), progress: state.progress, model: state.model }, pollAbort.signal)) as { job: Job | null };
      if (r.job) await runJob(r.job);
      else if (state.phase !== "ready") await sleep(5000);
    } catch {
      if (running) await sleep(3000);
    }
  }
}

type Adapter = { features: { has(name: string): boolean } };

/** null = no usable WebGPU; otherwise whether the GPU supports 16-bit shaders. */
async function webgpuSupport(): Promise<{ f16: boolean } | null> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<Adapter | null> } }).gpu;
  if (!gpu) return null;
  try {
    const adapter = await gpu.requestAdapter();
    return adapter ? { f16: adapter.features.has("shader-f16") } : null;
  } catch {
    return null;
  }
}

function describe(e: unknown): string {
  const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  return msg.slice(0, 400);
}

/** Rough cause of a load failure, from the error text of WebLLM / the browser. */
export function classifyLoadError(message: string): ErrorKind {
  if (/quota|storage|disk|space/i.test(message)) return "storage";
  if (/fetch|network|load failed|connection|cors|404|503/i.test(message)) return "network";
  if (/gpu|device|shader|adapter|buffer|out of memory|limit|feature/i.test(message)) return "gpu";
  return "other";
}

/** The engine cannot answer any more, as opposed to one unusable reply. */
export function isEngineLost(message: string): boolean {
  return /device (was |is )?(lost|destroyed)|gpudevice|devicelost|out of memory|context lost|already been disposed|not loaded|notloaded/i.test(message);
}

/** Loading step from WebLLM's progress text; unknown texts keep the last step. */
export function loadStage(text: string): LoadStage | null {
  if (/shader|gpu/i.test(text)) return "gpu";
  if (/from cache/i.test(text)) return "cache";
  if (/fetch|download/i.test(text)) return "download";
  return null;
}

function dropEngine() {
  worker?.terminate();
  worker = null;
  engine = null;
}

/** Free browser storage in bytes, or null when the browser does not tell. */
async function freeStorage(): Promise<number | null> {
  try {
    const e = await navigator.storage?.estimate();
    if (!e || e.quota === undefined) return null;
    return e.quota - (e.usage ?? 0);
  } catch {
    return null;
  }
}

/** The large WebLLM library is only loaded when there is a model store at all. */
async function isDownloaded(model: BrowserModelId): Promise<boolean> {
  try {
    if (!(await caches.has("webllm/model"))) return false;
    const { hasModelInCache } = await import("@mlc-ai/web-llm");
    return await hasModelInCache(model);
  } catch {
    return false;
  }
}

/** Starts hosting in this tab (if no other tab does). Safe to call repeatedly. */
export function startHost() {
  if (running || typeof window === "undefined") return;
  running = true;
  set({ phase: "checking", progress: 0 });
  const begin = async () => {
    set({ phase: "checking" });
    const support = await webgpuSupport();
    if (!support) {
      set({ phase: "unsupported" });
    } else {
      set({ model: pickBrowserModel(support.f16) });
      const cached = await isDownloaded(state.model);
      if (cached) void loadModel();
      else set({ phase: "needs_download" });
    }
    await loop();
  };
  if (navigator.locks) {
    set({ phase: "standby" });
    void navigator.locks.request("neurolearn-webllm", () => {
      if (!running) return;
      return new Promise<void>((resolve) => {
        releaseLock = resolve;
        void begin().finally(resolve);
      });
    });
  } else void begin();
}

/** Downloads (first time) or loads the model from the cache. */
export async function loadModel() {
  if (engine || state.phase === "loading" || state.phase === "unsupported" || state.phase === "standby") return;
  set({ phase: "loading", progress: 0, stage: null, error: null, errorKind: null });
  try {
    // ask the browser to keep the model (less risk of eviction); ignored where unsupported
    await navigator.storage?.persist?.().catch(() => false);
    const free = await freeStorage();
    const need = BROWSER_MODEL_SIZE_GB[state.model] * 1.1e9;
    if (free !== null && free < need) {
      set({ phase: "error", error: `storage: ${Math.round(free / 1e6)} MB free, ${Math.round(need / 1e6)} MB needed`, errorKind: "storage" });
      return;
    }
    const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    engine = await CreateWebWorkerMLCEngine(worker, state.model, {
      initProgressCallback: (r) => {
        if (state.phase === "loading") set({ progress: Math.max(0, Math.min(1, r.progress)), stage: loadStage(r.text) ?? state.stage });
      },
    });
    set({ phase: "ready", progress: 1 });
  } catch (e) {
    console.error("[webllm] load failed", e);
    dropEngine();
    const error = describe(e);
    set({ phase: "error", error, errorKind: classifyLoadError(error) });
  }
}

/** Stops hosting (switched to Ollama or app closed) and frees the GPU memory. */
export async function stopHost() {
  running = false;
  pollAbort?.abort();
  kick();
  releaseLock?.();
  releaseLock = null;
  const e = engine;
  engine = null;
  await e?.unload().catch(() => {});
  worker?.terminate();
  worker = null;
  set({ phase: "off", progress: 0 });
}

/** Removes the downloaded model from the browser cache. */
export async function deleteModel() {
  await stopHost();
  const { deleteModelAllInfoInCache } = await import("@mlc-ai/web-llm");
  await deleteModelAllInfoInCache(state.model).catch(() => {});
}
