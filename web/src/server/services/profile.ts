import { and, asc, desc, eq, sql } from "drizzle-orm";
import fs from "node:fs";
import { getDb } from "../db/client";
import { areas, documents, profile, profileRuns, profileTrials, settings } from "../db/schema";
import { AppError, notFound } from "../errors";
import { newId } from "../ids";
import { now } from "../clock";
import { config } from "../config";
import { DEFAULT_LOCALE } from "@/i18n";
import { removeStored } from "../files/storage";
import {
  NETWORKS,
  LEGACY_QUESTIONS_PER_FORMAT,
  assignmentForRun,
  correctAnswer,
  isCurrentAssignment,
  planItems,
  questionsFor,
  testPlan,
  isAgeGroup,
  suggestStartFormat,
  summarizeTest,
  explainResult,
  isFormat,
  type Format,
  type NetworkId,
  type TestMode,
  type TrialItem,
} from "@/domain/learning";

export type ProfileRow = typeof profile.$inferSelect;

export function getProfileRow(): ProfileRow {
  const db = getDb();
  let p = db.select().from(profile).where(eq(profile.id, 1)).get();
  if (!p) {
    db.insert(profile).values({ id: 1, locale: DEFAULT_LOCALE }).onConflictDoNothing().run();
    p = db.select().from(profile).where(eq(profile.id, 1)).get()!;
  }
  return p;
}

export function updateProfile(patch: Partial<Omit<ProfileRow, "id" | "createdAt">>) {
  getProfileRow();
  if (Object.keys(patch).length) getDb().update(profile).set(patch).where(eq(profile.id, 1)).run();
  return getProfileRow();
}

function getRun(runId: string) {
  const r = getDb().select().from(profileRuns).where(eq(profileRuns.id, runId)).get();
  if (!r) throw notFound("run_not_found");
  return r;
}

/**
 * Starts a new run or resumes the active one (pause and later continuation).
 * `mode` (with or without sound) can change until the first answer is stored;
 * after that the running test keeps its formats.
 */
export function startOrResumeRun(mode?: TestMode) {
  const db = getDb();
  const active = db.select().from(profileRuns).where(eq(profileRuns.status, "active")).orderBy(desc(profileRuns.startedAt)).get();
  if (active && isCurrentAssignment(active.assignment)) {
    const answered = db.select({ id: profileTrials.id }).from(profileTrials).where(eq(profileTrials.runId, active.id)).get();
    if (mode && !answered) {
      const next = assignmentForRun(active.runIndex, mode);
      db.update(profileRuns).set({ order: next.order, assignment: next.networkFor }).where(eq(profileRuns.id, active.id)).run();
    }
    return runState(active.id);
  }
  // an unfinished run from the previous test version cannot be continued with the new material
  if (active) db.update(profileRuns).set({ status: "abandoned", finishedAt: now() }).where(eq(profileRuns.id, active.id)).run();
  const runIndex = db.select({ n: sql<number>`count(*)` }).from(profileRuns).get()!.n;
  const { order, networkFor } = assignmentForRun(runIndex, mode);
  const id = newId();
  // the age band is fixed per run, so a later change in the settings does not mix question sets
  const ageGroup = getProfileRow().ageGroup ?? null;
  db.insert(profileRuns).values({ id, runIndex, order, assignment: networkFor, status: "active", ageGroup, startedAt: now() }).run();
  updateProfile({ onboarding: "in_progress" });
  return runState(id);
}

type Step =
  | { type: "learn"; format: Format; network: NetworkId; position: number }
  | { type: "pause"; format: Format; network: NetworkId; position: number }
  | { type: "recall"; format: Format; network: NetworkId; position: number }
  | { type: "survey" }
  | { type: "done" };

/** Full run state, reconstructed from stored trials. A reload or language switch keeps it. */
export function runState(runId: string) {
  const run = getRun(runId);
  const trials = getDb().select().from(profileTrials).where(eq(profileTrials.runId, runId)).orderBy(asc(profileTrials.id)).all();
  const order = run.order as Format[];
  const assignment = run.assignment as Record<Format, NetworkId>;
  const plan = testPlan(run.ageGroup);
  const has = (network: string, item: string, phase: string) => trials.some((t) => t.network === network && t.item === item && t.phase === phase);
  let step: Step = { type: "survey" };
  const learnedAll = (f: Format) => plan.learnItems.every((item) => has(assignment[f], item, "learn"));
  const recalledAll = (f: Format) => plan.recallItems.every((item) => has(assignment[f], item, "recall"));
  const learnDone = order.every(learnedAll);
  const recallStarted = trials.some((t) => t.phase === "recall");
  const recallDone = order.every(recalledAll);
  if (run.status !== "active") step = { type: "done" };
  else if (!learnDone) {
    const i = order.findIndex((f) => !learnedAll(f));
    step = { type: "learn", format: order[i], network: assignment[order[i]], position: i + 1 };
  } else if (!recallDone) {
    const i = order.findIndex((f) => !recalledAll(f));
    step = { type: recallStarted || i > 0 ? "recall" : "pause", format: order[i], network: assignment[order[i]], position: i + 1 };
  }
  const stepQuestions =
    step.type === "learn" || step.type === "recall" || step.type === "pause"
      ? questionsFor(step.network, step.type === "learn" ? "learn" : "recall", run.id, planItems(plan, step.type === "learn" ? "learn" : "recall"), plan.options).map((q) => ({
          ...q,
          answered: trials.find((t) => t.network === q.network && t.item === q.item && t.phase === q.phase)?.choice ?? null,
        }))
      : [];
  const network = step.type === "learn" ? NETWORKS[step.network] : null;
  return {
    run: { id: run.id, runIndex: run.runIndex, order, assignment, status: run.status, accessibilitySwitch: run.accessibilitySwitch, startFormat: run.startFormat, startBasis: run.startBasis, ageGroup: plan.ageGroup },
    plan,
    step,
    // the network to learn is only sent during its learn step
    network: network ? { id: network.id, theme: network.theme, route: network.route, branch: network.branch } : null,
    questions: stepQuestions,
    progress: { answered: trials.length, total: order.length * (plan.learnItems.length + plan.recallItems.length) },
  };
}

/**
 * POST /profile/trials: stores the first answer per run, network, item and phase,
 * with active time and optional confidence. Correctness is computed here.
 */
export function recordTrial(input: { runId: string; network: NetworkId; item: TrialItem; phase: "learn" | "recall"; choice: string; elapsedMs: number; confidence?: number | null }) {
  const db = getDb();
  const run = getRun(input.runId);
  if (run.status !== "active") throw new AppError("run_closed", 409);
  const assignment = run.assignment as Record<Format, NetworkId>;
  const format = (Object.keys(assignment) as Format[]).find((f) => assignment[f] === input.network);
  if (!format) throw new AppError("network_not_in_run", 400);
  if (!isCurrentAssignment(assignment)) throw new AppError("run_closed", 409);
  if (!planItems(testPlan(run.ageGroup), input.phase).includes(input.item)) throw new AppError("item_phase_mismatch", 400);
  const existing = db
    .select()
    .from(profileTrials)
    .where(and(eq(profileTrials.runId, run.id), eq(profileTrials.network, input.network), eq(profileTrials.item, input.item), eq(profileTrials.phase, input.phase)))
    .get();
  if (existing) {
    if (existing.choice !== input.choice) throw new AppError("already_answered", 409);
    return { correct: existing.correct, state: runState(run.id) };
  }
  const correct = correctAnswer(NETWORKS[input.network], input.item) === input.choice;
  db.insert(profileTrials)
    .values({
      runId: run.id,
      network: input.network,
      format,
      position: (run.order as Format[]).indexOf(format) + 1,
      item: input.item,
      phase: input.phase,
      choice: input.choice,
      correct,
      elapsedMs: input.elapsedMs,
      confidence: input.confidence ?? null,
      createdAt: now(),
    })
    .run();
  return { correct, state: runState(run.id) };
}

/** Accessibility-related format change: the comparison for this run is dropped. */
export function markAccessibilitySwitch(runId: string) {
  getDb().update(profileRuns).set({ accessibilitySwitch: true }).where(eq(profileRuns.id, runId)).run();
  return runState(runId);
}

export function finishRun(runId: string) {
  const run = getRun(runId);
  const state = runState(runId);
  if (state.step.type !== "survey" && state.step.type !== "done") throw new AppError("run_incomplete", 409);
  const p = getProfileRow();
  const s = suggestionForRun(run, p.preferredFormat as Format | null);
  getDb()
    .update(profileRuns)
    .set({ status: "done", finishedAt: now(), startFormat: s.format, startBasis: s.basis })
    .where(eq(profileRuns.id, run.id))
    .run();
  updateProfile({ onboarding: "done" });
  return getProfileView();
}

type RunRow = typeof profileRuns.$inferSelect;

/** Runs of the first test version asked fewer questions per format. */
function questionsPerFormat(run: RunRow) {
  return isCurrentAssignment(run.assignment) ? testPlan(run.ageGroup).learnItems.length : LEGACY_QUESTIONS_PER_FORMAT;
}

function suggestionForRun(run: RunRow, preference: Format | null) {
  const trials = getDb().select().from(profileTrials).where(eq(profileTrials.runId, run.id)).all();
  const s = suggestStartFormat(
    trials.map((t) => ({ format: t.format as Format, phase: t.phase, correct: t.correct })),
    preference,
    questionsPerFormat(run),
    run.order as Format[],
  );
  if (run.accessibilitySwitch) return { ...s, format: null, basis: "accessibility" as const };
  return s;
}

const CHOSEN_KEY = "chosen_start_format";

export function chooseStartFormat(format: Format | null) {
  const db = getDb();
  if (format === null) db.delete(settings).where(eq(settings.key, CHOSEN_KEY)).run();
  else db.insert(settings).values({ key: CHOSEN_KEY, value: format }).onConflictDoUpdate({ target: settings.key, set: { value: format } }).run();
  return getProfileView();
}

const TOUR_KEY = "tour_seen";

/** The tour through the app is offered until it was finished or skipped once. */
export function setTourSeen(seen: boolean) {
  const db = getDb();
  if (!seen) db.delete(settings).where(eq(settings.key, TOUR_KEY)).run();
  else db.insert(settings).values({ key: TOUR_KEY, value: "1" }).onConflictDoNothing().run();
}

export function tourSeen(): boolean {
  return getDb().select().from(settings).where(eq(settings.key, TOUR_KEY)).get() !== undefined;
}

/** The format a new unit starts with: own choice first, then the last completed run. */
export function latestStartFormat(): Format | null {
  const db = getDb();
  const chosen = db.select().from(settings).where(eq(settings.key, CHOSEN_KEY)).get()?.value;
  if (isFormat(chosen)) return chosen;
  const run = db.select().from(profileRuns).where(eq(profileRuns.status, "done")).orderBy(desc(profileRuns.finishedAt)).get();
  return isFormat(run?.startFormat) ? run.startFormat : null;
}

/** GET /profile: start value and later observations stay separate. */
export function getProfileView() {
  const db = getDb();
  const p = getProfileRow();
  const runs = db.select().from(profileRuns).orderBy(asc(profileRuns.runIndex)).all();
  const lastDone = [...runs].reverse().find((r) => r.status === "done") ?? null;
  const active = runs.find((r) => r.status === "active") ?? null;
  const trials = lastDone ? db.select().from(profileTrials).where(eq(profileTrials.runId, lastDone.id)).all() : [];
  const suggestion = lastDone ? suggestionForRun(lastDone, p.preferredFormat as Format | null) : null;
  const summary = lastDone
    ? summarizeTest(trials.map((t) => ({ format: t.format as Format, phase: t.phase, correct: t.correct, elapsedMs: t.elapsedMs, confidence: t.confidence })), lastDone.order as Format[])
    : null;
  const explanation =
    summary && suggestion
      ? explainResult({ summary, basis: suggestion.basis, startFormat: isFormat(lastDone?.startFormat) ? lastDone.startFormat : suggestion.format, preference: isFormat(p.preferredFormat) ? p.preferredFormat : null })
      : null;
  const chosen = db.select().from(settings).where(eq(settings.key, CHOSEN_KEY)).get()?.value ?? null;
  return {
    profile: {
      locale: p.locale,
      onboarding: p.onboarding,
      ageGroup: isAgeGroup(p.ageGroup) ? p.ageGroup : null,
      preferredFormat: p.preferredFormat,
      motivation: p.motivation,
      concentration: p.concentration,
      studyMinutes: p.studyMinutes,
      methods: p.methods ?? [],
      habits: p.habits,
    },
    startFormat: lastDone?.startFormat ?? null,
    startBasis: lastDone?.startBasis ?? null,
    tourSeen: tourSeen(),
    chosenFormat: isFormat(chosen) ? chosen : null,
    effectiveStartFormat: latestStartFormat(),
    suggestion,
    summary,
    explanation,
    lastRun: lastDone
      ? {
          id: lastDone.id,
          runIndex: lastDone.runIndex,
          finishedAt: lastDone.finishedAt,
          order: lastDone.order,
          assignment: lastDone.assignment,
          accessibilitySwitch: lastDone.accessibilitySwitch,
          ageGroup: testPlan(lastDone.ageGroup).ageGroup,
          trials: trials.map((t) => ({ format: t.format, network: t.network, item: t.item, phase: t.phase, correct: t.correct, elapsedMs: t.elapsedMs, confidence: t.confidence })),
        }
      : null,
    activeRunId: active?.id ?? null,
    runCount: runs.filter((r) => r.status === "done").length,
  };
}

/** Counts shown before the reset is confirmed. */
export function resetPreview() {
  const db = getDb();
  return {
    areas: db.select({ n: sql<number>`count(*)` }).from(areas).get()!.n,
    documents: db.select({ n: sql<number>`count(*)` }).from(documents).get()!.n,
    runs: db.select({ n: sql<number>`count(*)` }).from(profileRuns).get()!.n,
  };
}

/** Deletes all local learning data, files, test results and voluntary profile answers. */
export function resetAllData() {
  const db = getDb();
  const docs = db.select({ storageKey: documents.storageKey }).from(documents).all();
  for (const d of docs) removeStored(d.storageKey);
  db.transaction((tx) => {
    tx.run(sql`DELETE FROM chunks`);
    tx.run(sql`DELETE FROM areas`);
    tx.run(sql`DELETE FROM profile_runs`);
    tx.run(sql`DELETE FROM profile`);
    tx.run(sql`DELETE FROM settings WHERE key <> 'clock_offset_ms'`);
  });
  // remove orphaned files, if any
  const dir = config().uploadDir;
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) fs.rmSync(`${dir}/${f}`, { force: true });
  db.$client.exec("INSERT INTO chunks_fts(chunks_fts) VALUES('rebuild')");
  return resetPreview();
}
