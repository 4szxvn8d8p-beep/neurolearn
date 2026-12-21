import { config } from "../config";
import { healthCheck } from "../db/client";
import { getProvider } from "../ai";
import { isSimulated, clockOffsetMs } from "../clock";

/** GET /health: database, search index, model and mode. No local paths are returned. */
export async function health() {
  const cfg = config();
  const db = healthCheck();
  const model = await getProvider().status();
  return {
    ok: db.db && db.fts && db.foreignKeys,
    db: db.db,
    fts: db.fts,
    foreignKeys: db.foreignKeys,
    model,
    mode: cfg.mode,
    clock: { simulated: db.db ? isSimulated() : false, offsetHours: db.db ? clockOffsetMs() / 3600000 : 0 },
    limits: { maxUploadMb: Math.round(cfg.maxUploadBytes / 1024 / 1024), maxPages: cfg.maxPages },
  };
}
