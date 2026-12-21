import { randomUUID } from "node:crypto";
import { AIError, type AIProvider, type ChatMessage, type ModelStatus } from "./types";
import { BROWSER_MODEL } from "@/lib/webllm/model";

export { BROWSER_MODEL };

/**
 * Browser model (WebLLM on WebGPU). The model runs in the learner's own browser tab;
 * the server stays in charge: it builds the prompts (retrieval, injection guard),
 * hands one job at a time to the tab via a long-poll bridge, and validates the reply
 * exactly like an Ollama reply. Nothing leaves the device.
 *
 * The bridge state lives on globalThis so all route handlers of this process share it.
 */

/** A tab that has not polled for this long counts as gone. */
const STALE_MS = 35_000;
/** Browser models are slower than Ollama on first token: allow more time. */
const MIN_TIMEOUT_MS = 90_000;
const MAX_QUEUE = 8;

export type EngineState = "needs_download" | "loading" | "ready" | "unsupported" | "error";

export type BridgeJob = { id: string; messages: ChatMessage[]; jsonSchema: object };

type PendingJob = BridgeJob & { taken: boolean; resolve: (s: string) => void; reject: (e: AIError) => void; timer: ReturnType<typeof setTimeout> };

type Bridge = {
  jobs: Map<string, PendingJob>;
  waiters: Set<() => void>;
  engine: { state: EngineState; progress: number; model: string; lastSeen: number } | null;
};

const g = globalThis as unknown as { __neurolearnBridge?: Bridge };
function bridge(): Bridge {
  g.__neurolearnBridge ??= { jobs: new Map(), waiters: new Set(), engine: null };
  return g.__neurolearnBridge;
}

function wake() {
  const b = bridge();
  for (const w of [...b.waiters]) w();
}

function liveEngine(now = Date.now()) {
  const e = bridge().engine;
  return e && now - e.lastSeen < STALE_MS ? e : null;
}

export function browserStatus(now = Date.now()): ModelStatus {
  const e = liveEngine(now);
  const model = e?.model ?? BROWSER_MODEL;
  const out = (state: ModelStatus["state"], progress?: number): ModelStatus => ({
    state,
    provider: "browser",
    model,
    label: `WebLLM · ${model}`,
    ...(progress !== undefined ? { progress } : {}),
  });
  if (!e) return out("offline");
  switch (e.state) {
    case "ready":
      return out("online");
    case "loading":
      return out("loading", e.progress);
    case "needs_download":
      return out("needs_download");
    case "unsupported":
      return out("unsupported");
    default:
      return out("offline");
  }
}

/**
 * Called by the hosting tab (POST /api/ai/bridge). Records the heartbeat and returns
 * the next open job, waiting up to `waitMs` for one. Only a ready engine gets jobs.
 */
export async function pollBridge(report: { state: EngineState; progress: number; model?: string }, waitMs: number, signal?: AbortSignal): Promise<BridgeJob | null> {
  const b = bridge();
  b.engine = { state: report.state, progress: report.progress, model: report.model ?? BROWSER_MODEL, lastSeen: Date.now() };
  if (report.state !== "ready") return null;
  const take = (): BridgeJob | null => {
    for (const j of b.jobs.values()) {
      if (!j.taken) {
        j.taken = true;
        return { id: j.id, messages: j.messages, jsonSchema: j.jsonSchema };
      }
    }
    return null;
  };
  const now = take();
  if (now || waitMs <= 0) return now;
  return new Promise((resolve) => {
    const done = (job: BridgeJob | null) => {
      clearTimeout(timer);
      b.waiters.delete(check);
      signal?.removeEventListener("abort", onAbort);
      resolve(job);
    };
    const check = () => {
      const job = take();
      if (job) done(job);
    };
    const onAbort = () => done(null);
    const timer = setTimeout(() => done(null), waitMs);
    b.waiters.add(check);
    signal?.addEventListener("abort", onAbort);
  });
}

/** Called by the hosting tab with the model's raw reply or an error code. */
export function completeJob(id: string, result: { content: string } | { error: "invalid_output" | "timeout" | "offline" }): boolean {
  const b = bridge();
  const j = b.jobs.get(id);
  if (!j || !j.taken) return false;
  b.jobs.delete(id);
  clearTimeout(j.timer);
  if ("content" in result) j.resolve(result.content);
  else j.reject(new AIError(result.error));
  return true;
}

export class BrowserProvider implements AIProvider {
  readonly kind = "browser" as const;
  readonly model = BROWSER_MODEL;

  constructor(private timeoutMs: number) {}

  async status(): Promise<ModelStatus> {
    return browserStatus();
  }

  chat(req: { messages: ChatMessage[]; jsonSchema: object; timeoutMs?: number }): Promise<string> {
    const st = browserStatus();
    if (st.state !== "online") return Promise.reject(new AIError("offline"));
    const b = bridge();
    if (b.jobs.size >= MAX_QUEUE) return Promise.reject(new AIError("timeout"));
    const id = randomUUID();
    const wait = Math.max(req.timeoutMs ?? this.timeoutMs, MIN_TIMEOUT_MS);
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        b.jobs.delete(id);
        reject(new AIError("timeout"));
      }, wait);
      b.jobs.set(id, { id, messages: req.messages, jsonSchema: req.jsonSchema, taken: false, resolve, reject, timer });
      wake();
    });
  }
}

/** Test helper: forget every engine and job. */
export function resetBridge() {
  const b = bridge();
  for (const j of b.jobs.values()) clearTimeout(j.timer);
  b.jobs.clear();
  b.waiters.clear();
  b.engine = null;
}
