/// <reference lib="webworker" />
import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import * as pdfWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs";
import Database, { persistAll, setSqlite3 } from "./shims/better-sqlite3";
import { flushPersisted, loadPersisted, seedReadOnly } from "./shims/fs";
import { exportBackup, restoreBackup } from "./backup";
import { ROUTES } from "./routes.generated";
import { MIGRATIONS } from "./migrations.generated";

declare const self: ServiceWorkerGlobalScope;

(globalThis as unknown as { pdfjsWorker: unknown }).pdfjsWorker = pdfWorker;

const scope = new URL(self.registration.scope);
const BASE = scope.pathname.replace(/\/$/, "");

process.env.ALLOWED_HOSTS = self.location.hostname;

function once(fn: () => Promise<void>): () => Promise<void> {
  let p: Promise<void> | null = null;
  return () => {
    p ??= fn().catch((e) => {
      p = null;
      throw e;
    });
    return p;
  };
}

const loadEngine = once(async () => {
  const s = await (sqlite3InitModule as unknown as (o: object) => ReturnType<typeof sqlite3InitModule>)({
    locateFile: (f: string) => new URL(f, scope).href,
    print: () => {},
    printErr: () => {},
  });
  setSqlite3(s);
  for (const [name, content] of Object.entries(MIGRATIONS)) seedReadOnly(`/app/drizzle/migrations/${name}`, content);
});

const init = once(async () => {
  await loadEngine();
  await loadPersisted();
});

self.addEventListener("install", (e) => {
  e.waitUntil(loadEngine().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener("message", (e) => {
  if (e.data === "claim") e.waitUntil(self.clients.claim());
});

function staticTarget(pathname: string, navigate: boolean): string | null {
  if (pathname !== BASE && !pathname.startsWith(BASE + "/")) return null;
  const rel = pathname.slice(BASE.length) || "/";
  const segs = rel.split("/");
  let changed = false;
  const idAt = (i: number) => {
    const m = segs[i]?.match(/^([^.]+)(\.(?:txt|html))?$/);
    if (m && m[1] !== "_" && !m[1].startsWith("__")) {
      segs[i] = "_" + (m[2] ?? "");
      changed = true;
    }
  };
  if (segs[1] === "areas" || segs[1] === "learn") idAt(2);
  if (segs[1] === "areas" && segs[3] === "documents") idAt(4);
  let out = segs.join("/");
  if (navigate) {
    const last = segs[segs.length - 1];
    if (out === "/" || out === "") out = "/index.html";
    else if (last === "") out = out.slice(0, -1) + ".html";
    else if (!last.includes(".")) out += ".html";
    changed = true;
  }
  return changed ? BASE + out : null;
}

function apiPath(pathname: string): string | null {
  if (pathname.startsWith("/api/")) return pathname;
  if (pathname.startsWith(BASE + "/api/")) return pathname.slice(BASE.length);
  return null;
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const api = apiPath(url.pathname);
  if (api) {
    event.respondWith(handleApi(event.request, api, url));
    return;
  }
  const { method, mode } = event.request;
  if (method !== "GET" && method !== "HEAD") return;
  const target = staticTarget(url.pathname, mode === "navigate" || method === "HEAD");
  if (target) {
    const headers = new Headers(event.request.headers);
    event.respondWith(fetch(new URL(target + url.search, url.origin), { method, headers, credentials: "same-origin" }));
  }
});

let saving: Promise<boolean> = Promise.resolve(true);

function save(): Promise<boolean> {
  saving = saving.then(async () => {
    try {
      persistAll();
      await flushPersisted();
      return true;
    } catch (e) {
      console.error("[storage] save_failed", e instanceof Error ? e.name : typeof e);
      return false;
    }
  });
  return saving;
}

function withSaveState(res: Response, saved: boolean): Response {
  if (saved) return res;
  const headers = new Headers(res.headers);
  headers.set("x-neurolearn-unsaved", "1");
  return new Response(res.body, { status: res.status, headers });
}

async function handleBackup(req: Request): Promise<Response> {
  if (req.method === "GET") {
    await save();
    return new Response(new Blob([exportBackup() as BlobPart]), { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } });
  }
  if (req.method !== "POST") return Response.json({ code: "method_not_allowed", messageKey: "error.internal", retryable: false }, { status: 405 });
  const undo = restoreBackup(new Uint8Array(await req.arrayBuffer()));
  if (!undo) return Response.json({ code: "backup_invalid", messageKey: "error.backup_invalid", retryable: false }, { status: 422 });
  if (await save()) return Response.json({ restored: true });
  undo();
  await save();
  return Response.json({ code: "storage_full", messageKey: "error.storage_full", retryable: true }, { status: 507 });
}

async function handleApi(original: Request, path: string, url: URL): Promise<Response> {
  try {
    await init();
  } catch {
    return Response.json({ code: "browser_storage", messageKey: "error.internal", retryable: true }, { status: 503 });
  }
  if (path === "/api/backup") return handleBackup(original);
  const match = matchRoute(path);
  if (!match) return Response.json({ code: "not_found", messageKey: "error.not_found", retryable: false }, { status: 404 });
  const handler = match.mod[original.method as keyof typeof match.mod] as unknown;
  if (typeof handler !== "function") return Response.json({ code: "method_not_allowed", messageKey: "error.internal", retryable: false }, { status: 405 });

  const headers = new Headers(original.headers);
  headers.set("x-forwarded-host", self.location.host);
  const reqInit: RequestInit = { method: original.method, headers, signal: original.signal };
  if (!["GET", "HEAD"].includes(original.method)) reqInit.body = await original.arrayBuffer();
  const req = new Request(new URL(path + url.search, url.origin), reqInit);

  const res = (await (handler as (r: Request, c: { params: Promise<Record<string, string>> }) => Promise<Response>)(req, {
    params: Promise.resolve(match.params),
  })) as Response;

  return withSaveState(res, await save());
}

function matchRoute(path: string) {
  const clean = path.replace(/\/$/, "");
  for (const r of ROUTES) {
    const m = clean.match(r.re);
    if (m) return { mod: r.mod, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
  }
  return null;
}

export { Database };
