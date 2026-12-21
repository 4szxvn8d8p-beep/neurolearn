import fs from "node:fs";
import path from "node:path";
import { config } from "../config";
import { newId } from "../ids";

/**
 * Local file storage outside public/. Files get internal names; the original
 * name is only stored as display text in the database.
 */
export function saveTemp(bytes: Uint8Array): string {
  const { tmpDir } = config();
  fs.mkdirSync(tmpDir, { recursive: true });
  const p = path.join(tmpDir, `${newId()}.part`);
  fs.writeFileSync(p, bytes, { mode: 0o600 });
  return p;
}

export function promote(tmpPath: string, storageKey: string) {
  const { uploadDir } = config();
  fs.mkdirSync(uploadDir, { recursive: true });
  fs.renameSync(tmpPath, filePath(storageKey));
}

export function filePath(storageKey: string): string {
  if (!/^[a-f0-9-]{36}$/.test(storageKey)) throw new Error("bad_storage_key");
  return path.join(config().uploadDir, `${storageKey}.pdf`);
}

export function readStored(storageKey: string): Buffer {
  return fs.readFileSync(filePath(storageKey));
}

export function removeStored(storageKey: string) {
  fs.rmSync(filePath(storageKey), { force: true });
}

export function storedExists(storageKey: string): boolean {
  return fs.existsSync(filePath(storageKey));
}

export function removeTemp(p: string | null) {
  if (p) fs.rmSync(p, { force: true });
}
