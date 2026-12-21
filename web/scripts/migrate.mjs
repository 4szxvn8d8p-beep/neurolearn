#!/usr/bin/env node
/** Applies the versioned Drizzle migrations to the app (and, with --demo, the demo) database. */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

const demo = process.argv.includes("--demo");
const dir = path.resolve(process.env.NEUROLEARN_DATA_DIR ?? (demo ? "data/demo" : "data/app"));
fs.mkdirSync(path.join(dir, "uploads"), { recursive: true });
fs.mkdirSync(path.join(dir, "tmp"), { recursive: true });
const sqlite = new Database(path.join(dir, "neurolearn.sqlite"));
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");
migrate(drizzle(sqlite), { migrationsFolder: path.resolve("drizzle/migrations") });
const fk = sqlite.pragma("foreign_keys", { simple: true });
sqlite.prepare("SELECT count(*) FROM chunks_fts").get();
sqlite.close();
console.log(`✓ Datenbank bereit (${path.relative(process.cwd(), dir) || dir}) · Fremdschlüssel ${fk === 1 ? "aktiv" : "AUS"} · FTS5 ok`);
