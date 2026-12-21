import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeDb, getDb } from "@/server/db/client";
import { setTestClock } from "@/server/clock";
import { setFakeResponder, setFakeState } from "@/server/ai/fake";

/** Each test gets its own temporary data directory (Auftrag 03). */
export function useTempData() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "neurolearn-test-"));
  process.env.NEUROLEARN_DATA_DIR = dir;
  process.env.NEUROLEARN_MODE = "test";
  process.env.AI_PROVIDER = "fake";
  setFakeState("offline");
  setFakeResponder(null);
  setTestClock(null);
  getDb();
  return {
    dir,
    restart() {
      closeDb();
      return getDb();
    },
    cleanup() {
      closeDb();
      setTestClock(null);
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

export const FIXTURE = path.resolve(__dirname, "../../../fixtures/Massstab.pdf");
export const fixtureBytes = () => new Uint8Array(fs.readFileSync(FIXTURE));
