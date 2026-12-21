import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { config } from "../config";
import * as schema from "./schema";

export type DB = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

type Holder = { file: string; db: DB; sqlite: Database.Database };
const g = globalThis as unknown as { __neurolearnDb?: Holder };

function migrationsDir(): string {
  const candidates = [path.resolve("drizzle/migrations"), path.resolve(process.cwd(), "web/drizzle/migrations")];
  const dir = candidates.find((d) => fs.existsSync(path.join(d, "meta/_journal.json")));
  if (!dir) throw new Error("migrations_missing");
  return dir;
}

/**
 * Opens (and migrates) the SQLite database for the configured data directory.
 * Foreign keys are enabled per connection; FTS5 is checked at start.
 */
export function getDb(): DB {
  const cfg = config();
  if (g.__neurolearnDb && g.__neurolearnDb.file === cfg.dbFile) return g.__neurolearnDb.db;
  if (g.__neurolearnDb) closeDb();
  fs.mkdirSync(cfg.dataDir, { recursive: true });
  fs.mkdirSync(cfg.uploadDir, { recursive: true });
  fs.mkdirSync(cfg.tmpDir, { recursive: true });
  const sqlite = new Database(cfg.dbFile);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 3000");
  const db = drizzle(sqlite, { schema }) as DB;
  migrate(db, { migrationsFolder: migrationsDir() });
  assertCapabilities(sqlite);
  g.__neurolearnDb = { file: cfg.dbFile, db, sqlite };
  cleanupStalledImports(sqlite, cfg.tmpDir);
  return db;
}

export function closeDb() {
  if (g.__neurolearnDb) {
    g.__neurolearnDb.sqlite.close();
    g.__neurolearnDb = undefined;
  }
}

function assertCapabilities(sqlite: Database.Database) {
  const fk = sqlite.pragma("foreign_keys", { simple: true });
  if (fk !== 1) throw new Error("foreign_keys_disabled");
  sqlite.prepare("SELECT count(*) FROM chunks_fts").get();
}

/** Imports interrupted by a crash or restart are marked failed; temp files are removed. */
function cleanupStalledImports(sqlite: Database.Database, tmpDir: string) {
  sqlite
    .prepare("UPDATE documents SET state = 'failed', error_code = 'interrupted' WHERE state IN ('received','extracting')")
    .run();
  for (const f of fs.readdirSync(tmpDir)) {
    try {
      fs.rmSync(path.join(tmpDir, f), { force: true, recursive: true });
    } catch {
      /* ignore */
    }
  }
}

export function healthCheck(): { db: boolean; fts: boolean; foreignKeys: boolean } {
  try {
    const db = getDb();
    const s = db.$client;
    return {
      db: true,
      foreignKeys: s.pragma("foreign_keys", { simple: true }) === 1,
      fts: !!s.prepare("SELECT count(*) AS n FROM chunks_fts").get(),
    };
  } catch {
    return { db: false, fts: false, foreignKeys: false };
  }
}
