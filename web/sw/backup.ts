/**
 * Backup of the browser version: one file with the SQLite image and the uploaded PDFs.
 *
 * Layout: magic line, 4 bytes header length (big endian), JSON header with the file
 * list, then the file contents one after the other. A backup is untrusted input: paths
 * are limited to the database and the upload folder, sizes must add up and the
 * database must be intact before anything is replaced.
 */
import { config } from "@/server/config";
import { closeDb, getDb } from "@/server/db/client";
import { MIGRATIONS } from "./migrations.generated";
import Database, { persistAll } from "./shims/better-sqlite3";
import { persistentFiles, replacePersistentFiles, rmSync, writeFileSync } from "./shims/fs";

const MAGIC = new TextEncoder().encode("NEUROLEARN-BACKUP-1\n");

export type BackupFile = { path: string; bytes: Uint8Array };

/** "db" or "uploads/<id>.pdf": independent of the data folder. */
const NAME = /^(db|uploads\/[a-f0-9-]{36}\.pdf)$/;

export function packBackup(files: BackupFile[]): Uint8Array {
  const header = new TextEncoder().encode(JSON.stringify({ files: files.map((f) => ({ path: f.path, size: f.bytes.length })) }));
  const out = new Uint8Array(MAGIC.length + 4 + header.length + files.reduce((n, f) => n + f.bytes.length, 0));
  out.set(MAGIC, 0);
  new DataView(out.buffer).setUint32(MAGIC.length, header.length);
  let at = MAGIC.length + 4;
  out.set(header, at);
  at += header.length;
  for (const f of files) {
    out.set(f.bytes, at);
    at += f.bytes.length;
  }
  return out;
}

/** null = not a complete NeuroLearn backup. */
export function unpackBackup(data: Uint8Array): BackupFile[] | null {
  if (data.length < MAGIC.length + 4 || MAGIC.some((b, i) => data[i] !== b)) return null;
  const headerLength = new DataView(data.buffer, data.byteOffset).getUint32(MAGIC.length);
  let at = MAGIC.length + 4 + headerLength;
  if (at > data.length) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(data.subarray(MAGIC.length + 4, at))) as { files?: Array<{ path?: unknown; size?: unknown }> };
    if (!Array.isArray(header.files)) return null;
    const out: BackupFile[] = [];
    for (const f of header.files) {
      if (typeof f.path !== "string" || !NAME.test(f.path) || out.some((x) => x.path === f.path)) return null;
      if (!Number.isInteger(f.size) || (f.size as number) < 0 || at + (f.size as number) > data.length) return null;
      out.push({ path: f.path, bytes: data.slice(at, at + (f.size as number)) });
      at += f.size as number;
    }
    return at === data.length && out.some((f) => f.path === "db") ? out : null;
  } catch {
    return null;
  }
}

export function exportBackup(): Uint8Array {
  getDb();
  persistAll();
  const { dbFile, uploadDir } = config();
  return packBackup(
    persistentFiles().flatMap((f) => {
      if (f.path === dbFile) return [{ path: "db", bytes: f.bytes }];
      const name = f.path.startsWith(`${uploadDir}/`) ? `uploads/${f.path.slice(uploadDir.length + 1)}` : "";
      return NAME.test(name) ? [{ path: name, bytes: f.bytes }] : [];
    }),
  );
}

/** Opens the image on its own and checks it: intact, a NeuroLearn database, not from a newer version. */
function databaseOk(bytes: Uint8Array): boolean {
  const probe = `${config().tmpDir}/restore-check.sqlite`;
  let db: Database | null = null;
  try {
    writeFileSync(probe, bytes);
    db = new Database(probe);
    if (db.pragma("quick_check", { simple: true }) !== "ok") return false;
    const applied = (db.prepare("SELECT count(*) AS n FROM __drizzle_migrations").get() as { n: number }).n;
    const known = Object.keys(MIGRATIONS).filter((f) => f.endsWith(".sql")).length;
    db.prepare("SELECT count(*) FROM profile").get();
    db.prepare("SELECT count(*) FROM attempts").get();
    return applied >= 1 && applied <= known;
  } catch {
    return false;
  } finally {
    db?.close();
    rmSync(probe, { force: true });
  }
}

/** Replaces all data with the backup. Returns a function that brings the old data back, null if the file is not usable. */
export function restoreBackup(data: Uint8Array): (() => void) | null {
  const files = unpackBackup(data);
  if (!files || !databaseOk(files.find((f) => f.path === "db")!.bytes)) return null;
  const { dbFile, uploadDir } = config();
  persistAll();
  const before = persistentFiles();
  const swap = (next: BackupFile[]) => {
    closeDb();
    replacePersistentFiles(next);
  };
  swap(files.map((f) => ({ path: f.path === "db" ? dbFile : `${uploadDir}/${f.path.slice("uploads/".length)}`, bytes: f.bytes })));
  try {
    getDb(); // applies missing migrations of an older backup
  } catch {
    swap(before);
    return null;
  }
  return () => swap(before);
}
