/**
 * NeuroLearn browser version: the service worker plays the local server.
 *
 * GitHub Pages only serves static files, so /api/* is answered here by the very
 * same route handlers and services as on the Node server (bundled by
 * scripts/build-sw.mjs with small shims for better-sqlite3, fs, path, crypto).
 * The server rules stay intact: prompts are built and replies validated here,
 * the page only renders and runs the WebLLM model over /api/ai/bridge.
 * Data lives in this browser only (IndexedDB), nothing is sent anywhere.
 */
/// <reference lib="webworker" />
import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import * as pdfWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs";
import Database, { persistAll, setSqlite3 } from "./shims/better-sqlite3";
import { flushPersisted, loadPersisted, seedReadOnly } from "./shims/fs";
import { ROUTES } from "./routes.generated";
import { MIGRATIONS } from "./migrations.generated";

declare const self: ServiceWorkerGlobalScope;

// PDF.js runs its parser in-process here (no nested workers in a service worker).
(globalThis as unknown as { pdfjsWorker: unknown }).pdfjsWorker = pdfWorker;

const scope = new URL(self.registration.scope);
const BASE = scope.pathname.replace(/\/$/, ""); // e.g. "/neurolearn"

process.env.ALLOWED_HOSTS = self.location.hostname;

let ready: Promise<void> | null = null;
function init(): Promise<void> {
  ready ??= (async () => {
    const s = await (sqlite3InitModule as unknown as (o: object) => ReturnType<typeof sqlite3InitModule>)({
      locateFile: (f: string) => new URL(f, scope).href,
      print: () => {},
      printErr: () => {},
    });
    setSqlite3(s);
    for (const [name, content] of Object.entries(MIGRATIONS)) seedReadOnly(`/app/drizzle/migrations/${name}`, content);
    await loadPersisted();
  })();
  ready.catch(() => {
    ready = null;
  });
  return ready;
}

self.addEventListener("install", (e) => {
  e.waitUntil(init().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});

/**
 * Maps a page request onto the exported files: dynamic pages exist once as a shell
 * with id "_" (also their .txt payloads), and navigations go straight to the
 * .html file, independent of how the host resolves extensionless paths.
 */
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
  // Next also probes pages with HEAD before prefetching them: treat those like navigations
  const target = staticTarget(url.pathname, mode === "navigate" || method === "HEAD");
  if (target) {
    const headers = new Headers(event.request.headers);
    event.respondWith(fetch(new URL(target + url.search, url.origin), { method, headers, credentials: "same-origin" }));
  }
});

let writeChain: Promise<void> = Promise.resolve();

async function handleApi(original: Request, path: string, url: URL): Promise<Response> {
  try {
    await init();
  } catch {
    return Response.json({ code: "browser_storage", messageKey: "error.internal", retryable: true }, { status: 503 });
  }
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

  // Save after every request that changed something (cheap when nothing did).
  writeChain = writeChain.then(async () => {
    persistAll();
    await flushPersisted();
  });
  await writeChain.catch(() => {});
  return res;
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
