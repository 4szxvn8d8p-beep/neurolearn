/**
 * better-sqlite3 replacement for the service worker, on the official SQLite WASM
 * build (FTS5 + trigram included). Implements the synchronous subset that
 * drizzle-orm/better-sqlite3 and the server code use. The database runs in memory;
 * its image is loaded from and saved to the fs shim (and so to IndexedDB).
 */
import { readBytes, writeBytes } from "./fs";

type Sqlite3 = any; // eslint-disable-line @typescript-eslint/no-explicit-any
type OoDb = any; // eslint-disable-line @typescript-eslint/no-explicit-any

let sqlite3: Sqlite3 | null = null;
const open = new Set<Database>();

/** Must run (awaited) before the first `new Database()`. */
export function setSqlite3(s: Sqlite3) {
  sqlite3 = s;
}

/** Writes every open database back to its file (called after each write request). */
export function persistAll() {
  for (const db of open) db.persist();
}

type Param = string | number | bigint | null | Uint8Array | boolean | undefined;

function bindable(params: Param[]): unknown[] | Record<string, unknown> | undefined {
  if (params.length === 0) return undefined;
  if (params.length === 1 && params[0] && typeof params[0] === "object" && !(params[0] instanceof Uint8Array)) {
    // named parameters: better-sqlite3 keys have no prefix
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(params[0] as Record<string, unknown>)) out[/^[:@$]/.test(k) ? k : `@${k}`] = norm(v as Param);
    return out;
  }
  return params.map(norm);
}

function norm(v: Param): unknown {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  return v;
}

class Statement {
  constructor(
    private readonly owner: Database,
    readonly source: string,
    private readonly rawMode = false,
  ) {}

  raw(on = true) {
    return new Statement(this.owner, this.source, on);
  }

  run(...params: Param[]) {
    const db = this.owner.db;
    db.exec({ sql: this.source, bind: bindable(params) });
    return { changes: db.changes(), lastInsertRowid: db.selectValue("SELECT last_insert_rowid()") as number };
  }

  all(...params: Param[]): unknown[] {
    return this.owner.db.exec({ sql: this.source, bind: bindable(params), rowMode: this.rawMode ? "array" : "object", returnValue: "resultRows" });
  }

  get(...params: Param[]): unknown {
    return this.all(...params)[0];
  }
}

type TxFn<A extends unknown[], R> = ((...a: A) => R) & { deferred: (...a: A) => R; immediate: (...a: A) => R; exclusive: (...a: A) => R };

export default class Database {
  readonly db: OoDb;
  private depth = 0;

  constructor(readonly file: string) {
    if (!sqlite3) throw new Error("sqlite_not_ready");
    this.db = new sqlite3.oo1.DB(":memory:");
    const bytes = readBytes(file);
    if (bytes && bytes.length) this.load(bytes);
    open.add(this);
  }

  private load(bytes: Uint8Array) {
    const { wasm, capi } = sqlite3;
    const p = wasm.allocFromTypedArray(bytes);
    const rc = capi.sqlite3_deserialize(
      this.db.pointer,
      "main",
      p,
      bytes.length,
      bytes.length,
      capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_RESIZEABLE,
    );
    if (rc) throw new Error(`sqlite_deserialize_${rc}`);
  }

  private savedChanges = -1;

  /** Saves the image when anything changed since the last save. */
  persist() {
    const n = sqlite3.capi.sqlite3_total_changes(this.db.pointer) as number;
    if (n === this.savedChanges) return;
    this.savedChanges = n;
    writeBytes(this.file, sqlite3.capi.sqlite3_js_db_export(this.db.pointer));
  }

  prepare(source: string) {
    return new Statement(this, source);
  }

  exec(source: string) {
    this.db.exec(source);
    return this;
  }

  pragma(source: string, opts?: { simple?: boolean }) {
    const rows = this.db.exec({ sql: `PRAGMA ${source}`, rowMode: "object", returnValue: "resultRows" }) as Record<string, unknown>[];
    if (opts?.simple) return rows[0] ? Object.values(rows[0])[0] : undefined;
    return rows;
  }

  transaction<A extends unknown[], R>(fn: (...a: A) => R): TxFn<A, R> {
    const wrap = (begin: string) => (...args: A): R => {
      const nested = this.depth > 0;
      const sp = `nl_sp${this.depth}`;
      this.db.exec(nested ? `SAVEPOINT ${sp}` : begin);
      this.depth++;
      try {
        const r = fn(...args);
        this.depth--;
        this.db.exec(nested ? `RELEASE ${sp}` : "COMMIT");
        return r;
      } catch (e) {
        this.depth--;
        this.db.exec(nested ? `ROLLBACK TO ${sp}; RELEASE ${sp}` : "ROLLBACK");
        throw e;
      }
    };
    const f = wrap("BEGIN") as TxFn<A, R>;
    f.deferred = wrap("BEGIN DEFERRED");
    f.immediate = wrap("BEGIN IMMEDIATE");
    f.exclusive = wrap("BEGIN EXCLUSIVE");
    return f;
  }

  close() {
    open.delete(this);
    this.db.close();
  }
}
