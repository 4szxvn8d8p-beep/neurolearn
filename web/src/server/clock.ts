import { getDb } from "./db/client";
import { settings } from "./db/schema";
import { eq } from "drizzle-orm";
import { config } from "./config";

let testNow: (() => number) | null = null;

export function setTestClock(fn: (() => number) | null) {
  testNow = fn;
}

export function clockOffsetMs(): number {
  if (config().mode === "normal") return 0;
  const row = getDb().select().from(settings).where(eq(settings.key, "clock_offset_ms")).get();
  return row ? Number(row.value) || 0 : 0;
}

export function now(): number {
  const base = testNow ? testNow() : Date.now();
  return base + clockOffsetMs();
}

export function isSimulated(): boolean {
  return clockOffsetMs() !== 0;
}

export function setClockOffset(ms: number) {
  if (config().mode === "normal") throw new Error("clock_offset_demo_only");
  getDb()
    .insert(settings)
    .values({ key: "clock_offset_ms", value: String(Math.trunc(ms)) })
    .onConflictDoUpdate({ target: settings.key, set: { value: String(Math.trunc(ms)) } })
    .run();
}
