/**
 * node:fs replacement for the service worker ("browser version").
 * Files live in memory and are mirrored to IndexedDB (store "files"), so uploads
 * and the SQLite image survive reloads. Only the synchronous calls the server
 * code uses are implemented. Read-only files (migrations) are seeded at start
 * and never persisted.
 */
import { Buffer } from "buffer";
import { idbApply, idbGetAll } from "../idb";

const files = new Map<string, Uint8Array>();
const dirs = new Set<string>(["/"]);
const readOnly = new Set<string>();
const dirty = new Set<string>();
const removed = new Set<string>();

function norm(p: string): string {
  return p.replace(/\/+$/, "") || "/";
}

function parentDirs(p: string) {
  const parts = norm(p).split("/").filter(Boolean);
  for (let i = 1; i < parts.length; i++) dirs.add("/" + parts.slice(0, i).join("/"));
}

function enoent(p: string): Error {
  const e = new Error(`ENOENT: no such file or directory, '${p}'`) as Error & { code: string };
  e.code = "ENOENT";
  return e;
}

/** Seeds bundled read-only files (e.g. migrations). */
export function seedReadOnly(path: string, content: string | Uint8Array) {
  const p = norm(path);
  files.set(p, typeof content === "string" ? new TextEncoder().encode(content) : content);
  readOnly.add(p);
  parentDirs(p);
}

/** Loads all persisted files from IndexedDB into memory. */
export async function loadPersisted() {
  for (const { key, value } of await idbGetAll<Uint8Array>("files")) {
    files.set(key, value);
    parentDirs(key);
  }
}

/**
 * Writes changed and deleted files to IndexedDB. A file only counts as saved after
 * the transaction is complete: when it fails (e.g. storage full), the next call
 * tries again with everything that is still open.
 */
export async function flushPersisted() {
  if (!dirty.size && !removed.size) return;
  const put = [...dirty].flatMap((p): Array<[string, Uint8Array]> => {
    const v = files.get(p);
    return v ? [[p, v]] : [];
  });
  const del = [...removed];
  await idbApply("files", put, del);
  // unchanged since the write started → saved; newer versions stay marked
  for (const [p, v] of put) if (files.get(p) === v) dirty.delete(p);
  for (const p of del) if (!files.has(p)) removed.delete(p);
}

/** All files that belong to the learner (no bundled files). */
export function persistentFiles(): Array<{ path: string; bytes: Uint8Array }> {
  return [...files].filter(([p]) => !readOnly.has(p)).map(([path, bytes]) => ({ path, bytes }));
}

/** Swaps the learner's files for another set (restore of a backup). */
export function replacePersistentFiles(next: Array<{ path: string; bytes: Uint8Array }>) {
  for (const { path } of persistentFiles()) rmSync(path);
  for (const f of next) writeFileSync(f.path, f.bytes);
}

/** Direct access for the SQLite shim (no Buffer copy). */
export function readBytes(p: string): Uint8Array | undefined {
  return files.get(norm(p));
}

export function writeBytes(p: string, bytes: Uint8Array) {
  writeFileSync(p, bytes);
}

export function existsSync(p: string): boolean {
  const n = norm(p);
  return files.has(n) || dirs.has(n);
}

export function mkdirSync(p: string, ...rest: unknown[]) {
  void rest; // options (recursive) are implied
  const n = norm(p);
  parentDirs(n);
  dirs.add(n);
}

export function writeFileSync(p: string, data: Uint8Array | string, ...rest: unknown[]) {
  void rest; // file mode has no meaning here
  const n = norm(p);
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  files.set(n, bytes);
  parentDirs(n);
  removed.delete(n);
  if (!readOnly.has(n)) dirty.add(n);
}

export function readFileSync(p: string, enc?: BufferEncoding | { encoding?: BufferEncoding }): Buffer | string {
  const v = files.get(norm(p));
  if (!v) throw enoent(p);
  const b = Buffer.from(v);
  const e = typeof enc === "string" ? enc : enc?.encoding;
  return e ? b.toString(e) : b;
}

export function renameSync(from: string, to: string) {
  const f = norm(from);
  const v = files.get(f);
  if (!v) throw enoent(from);
  rmSync(f);
  writeFileSync(to, v);
}

export function rmSync(p: string, opts?: { force?: boolean; recursive?: boolean }) {
  const n = norm(p);
  if (files.has(n)) {
    files.delete(n);
    dirty.delete(n);
    removed.add(n);
    return;
  }
  if (dirs.has(n)) {
    for (const k of [...files.keys()]) if (k.startsWith(n + "/")) rmSync(k);
    for (const d of [...dirs]) if (d === n || d.startsWith(n + "/")) dirs.delete(d);
    return;
  }
  if (!opts?.force) throw enoent(p);
}

export function readdirSync(p: string): string[] {
  const n = norm(p);
  const prefix = n === "/" ? "/" : n + "/";
  const out = new Set<string>();
  for (const k of [...files.keys(), ...dirs]) {
    if (k.startsWith(prefix) && k !== n) out.add(k.slice(prefix.length).split("/")[0]);
  }
  return [...out];
}

const fs = { existsSync, mkdirSync, writeFileSync, readFileSync, renameSync, rmSync, readdirSync };
export default fs;
