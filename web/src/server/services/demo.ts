import fs from "node:fs";
import path from "node:path";
import { eq, inArray } from "drizzle-orm";
import { closeDb, getDb } from "../db/client";
import { questions, sessions, settings, topics } from "../db/schema";
import { DEFAULT_LOCALE } from "@/i18n";
import { config } from "../config";
import { AppError } from "../errors";
import { setTestClock } from "../clock";
import { createArea } from "./areas";
import { importPdf, setSelectedPages } from "./documents";
import { proposeTopics, updateTopic } from "./topics";
import { createSession, submitAttempt } from "./sessions";

const SEED_KEY = "demo_seeded";
const HOUR = 3600 * 1000;

export function fixturePath(): string {
  const candidates = [path.resolve("../fixtures/Map-Scale.pdf"), path.resolve("fixtures/Map-Scale.pdf"), path.resolve(process.cwd(), "../fixtures/Map-Scale.pdf")];
  const p = candidates.find((c) => fs.existsSync(c));
  if (!p) throw new AppError("fixture_missing", 500);
  return p;
}

/** True when the separate demo data set is active. */
export function isDemo() {
  return config().mode === "demo";
}

let seeding: Promise<void> | null = null;

/** Seeds the demo data set once (only in demo mode, only into the demo data directory). */
export async function ensureDemoSeed() {
  if (!isDemo()) return;
  const db = getDb();
  if (db.select().from(settings).where(eq(settings.key, SEED_KEY)).get()) return;
  seeding ??= seedExampleHistory().finally(() => {
    seeding = null;
  });
  await seeding;
}

/**
 * A clearly labelled, fictitious example history ("Example history") so the profile
 * charts can be explained. All sessions are marked prepared and never count
 * for the format comparison. The live demo creates its own area separately.
 */
async function seedExampleHistory() {
  const db = getDb();
  if (db.select().from(settings).where(eq(settings.key, SEED_KEY)).get()) return;
  const area = createArea({ title: "Example history (fictitious)", kind: "topic", description: "Prepared sample data for the demo. Does not count for comparisons.", examAt: null }, { isExample: true });
  const bytes = new Uint8Array(fs.readFileSync(fixturePath()));
  const { document } = await importPdf(area.id, { name: "Map-Scale.pdf", bytes });
  setSelectedPages(document.id, [1]);
  await proposeTopics(area.id, { locale: DEFAULT_LOCALE });
  const topic = db.select().from(topics).where(eq(topics.areaId, area.id)).get();
  if (!topic) throw new AppError("seed_failed", 500);
  updateTopic(topic.id, { status: "confirmed" });

  const base = Date.now() - 6 * 24 * HOUR;
  const plan: Array<{ at: number; format: "text" | "diagram" | "practice"; kind: "now" | "review"; right: number; confidentWrong?: boolean }> = [
    { at: base, format: "diagram", kind: "now", right: 3 },
    { at: base + 24 * HOUR, format: "practice", kind: "now", right: 4 },
    { at: base + 50 * HOUR, format: "practice", kind: "review", right: 5 },
    { at: base + 4 * 24 * HOUR, format: "text", kind: "now", right: 4, confidentWrong: true },
  ];
  try {
    for (const step of plan) {
      setTestClock(() => step.at);
      const view = createSession(topic.id, { format: step.format, kind: step.kind });
      db.update(sessions).set({ prepared: true }).where(eq(sessions.id, view.session.id)).run();
      const qs = db.select().from(questions).where(eq(questions.sessionId, view.session.id)).all().sort((a, b) => a.position - b.position);
      qs.forEach((q, i) => {
        const correct = i < step.right;
        setTestClock(() => step.at + (i + 1) * 40_000);
        submitAttempt({ requestId: `seed-${q.id}`, questionId: q.id, answer: answerFor(q, correct), confidence: correct ? 4 : step.confidentWrong ? 5 : 2, elapsedMs: 25_000 + i * 3000 });
      });
    }
  } finally {
    setTestClock(null);
  }
  db.insert(settings).values({ key: SEED_KEY, value: new Date().toISOString() }).onConflictDoNothing().run();
}

function answerFor(q: typeof questions.$inferSelect, correct: boolean): Record<string, unknown> {
  const key = q.answer as Record<string, unknown>;
  if (correct) return key;
  if (q.kind === "choice") {
    const opts = (q.public as { options: Array<{ id: string }> }).options;
    return { optionId: opts.find((o) => o.id !== key.optionId)!.id };
  }
  if (q.kind === "number") return { value: Number(key.value) * 10 };
  if (q.kind === "match") {
    const pairs = key.pairs as Record<string, string>;
    const ls = Object.keys(pairs);
    return { pairs: Object.fromEntries(ls.map((l, i) => [l, pairs[ls[(i + 1) % ls.length]]])) };
  }
  return { index: (Number(key.index) + 1) % 4 };
}

/** Deletes only the demo data directory and seeds it again. */
export async function resetDemo() {
  if (!isDemo()) throw new AppError("demo_only", 403);
  const dir = config().dataDir;
  if (!/[\\/]demo$/.test(dir) && !dir.includes(`${path.sep}demo`)) throw new AppError("demo_dir_guard", 500);
  closeDb();
  fs.rmSync(dir, { recursive: true, force: true });
  await ensureDemoSeed();
}

export function demoSessionIds(): string[] {
  const db = getDb();
  return db.select({ id: sessions.id }).from(sessions).where(inArray(sessions.prepared, [true])).all().map((s) => s.id);
}
