import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { getDb } from "../db/client";
import { areas, attempts, decisions, helpEvents, questions, sessions, topics } from "../db/schema";
import { preferred, rankFormats, reviewEligibility, type EligibilityReason, type Format, type Observation } from "@/domain/learning";

export type ObservationRow = Observation & {
  reviewSessionId: string;
  topicTitle: string;
  reason: EligibilityReason;
  reviewStartedAt: number;
  isExample: boolean;
};

/**
 * Builds observations for the format comparison. The adapter sets `eligible` only
 * for a real, free, first review 24–48 h after the unique origin session
 * (reference README). Profile trials are never part of this list, and neither are
 * topics with question cards: they look the same in every format.
 */
export function observations(): ObservationRow[] {
  const db = getDb();
  const reviewsDone = db
    .select({ s: sessions, d: decisions, topicTitle: topics.title, isExample: areas.isExample })
    .from(sessions)
    .innerJoin(decisions, eq(decisions.sessionId, sessions.id))
    .innerJoin(topics, eq(topics.id, sessions.topicId))
    .innerJoin(areas, eq(areas.id, topics.areaId))
    .where(and(eq(sessions.kind, "review"), isNotNull(sessions.finishedAt), eq(areas.state, "active"), isNotNull(topics.scaleDenominator)))
    .orderBy(asc(sessions.startedAt))
    .all();
  const firstByOrigin = new Map<string, string>();
  for (const r of reviewsDone) if (r.s.originId && !firstByOrigin.has(r.s.originId)) firstByOrigin.set(r.s.originId, r.s.id);
  const out: ObservationRow[] = [];
  for (const r of reviewsDone) {
    if (!r.s.originId) continue;
    const origin = db.select().from(sessions).where(eq(sessions.id, r.s.originId)).get();
    if (!origin?.finishedAt) continue;
    const reason = reviewEligibility({
      originFinishedAt: new Date(origin.finishedAt),
      originFormat: origin.format,
      originSimulated: origin.simulated || origin.prepared,
      reviewStartedAt: new Date(r.s.startedAt),
      reviewFormat: r.s.formatSwitched ? "mixed" : r.s.format,
      reviewAssisted: r.d.assisted,
      reviewSimulated: r.s.simulated || r.s.prepared,
      isFirstReviewOfOrigin: firstByOrigin.get(r.s.originId) === r.s.id,
    });
    out.push({
      topic: r.s.topicId,
      level: r.s.level,
      format: origin.format as Format,
      session: origin.id,
      retained: r.d.correct / r.d.total,
      eligible: reason === "ok",
      reviewSessionId: r.s.id,
      topicTitle: r.topicTitle,
      reason,
      reviewStartedAt: r.s.startedAt,
      isExample: r.isExample,
    });
  }
  return out;
}

export function measuredPreference(topicId: string, level: string): Format | null {
  const rows = observations().filter((o) => o.eligible);
  // only the first eligible observation per origin session is used
  const seen = new Set<string>();
  const unique = rows.filter((o) => (seen.has(o.session) ? false : (seen.add(o.session), true)));
  return preferred(unique, topicId, level);
}

/** Aggregated, honest statistics for the profile view. All values come from stored attempts. */
export function progressStats() {
  const db = getDb();
  const finished = db
    .select({ s: sessions, d: decisions, topicTitle: topics.title, scaleDenominator: topics.scaleDenominator, areaTitle: areas.title, isExample: areas.isExample })
    .from(sessions)
    .innerJoin(decisions, eq(decisions.sessionId, sessions.id))
    .innerJoin(topics, eq(topics.id, sessions.topicId))
    .innerJoin(areas, eq(areas.id, topics.areaId))
    .where(and(isNotNull(sessions.finishedAt), eq(areas.state, "active")))
    .orderBy(asc(sessions.finishedAt))
    .all();
  const ids = finished.map((f) => f.s.id);
  const qs = ids.length ? db.select({ id: questions.id, sessionId: questions.sessionId }).from(questions).where(inArray(questions.sessionId, ids)).all() : [];
  const ats = qs.length ? db.select().from(attempts).where(inArray(attempts.questionId, qs.map((q) => q.id))).all() : [];
  const helps = qs.length ? db.select().from(helpEvents).where(inArray(helpEvents.questionId, qs.map((q) => q.id))).all() : [];
  const sessionOf = new Map(qs.map((q) => [q.id, q.sessionId]));

  const timeline = finished.map((f) => {
    const own = ats.filter((a) => sessionOf.get(a.questionId) === f.s.id);
    return {
      sessionId: f.s.id,
      finishedAt: f.s.finishedAt!,
      topicId: f.s.topicId,
      topicTitle: f.topicTitle,
      cards: !f.scaleDenominator,
      areaTitle: f.areaTitle,
      kind: f.s.kind,
      format: f.s.format,
      variant: f.s.variant,
      action: f.d.action,
      correct: f.d.correct,
      total: f.d.total,
      rate: f.d.correct / f.d.total,
      activeMs: own.reduce((acc, a) => acc + a.elapsedMs, 0),
      assisted: f.d.assisted,
      simulated: f.s.simulated,
      example: f.isExample || f.s.prepared,
    };
  });

  const byFormat = (["text", "diagram", "practice"] as Format[]).map((format) => {
    const rows = timeline.filter((t) => t.format === format && t.kind === "now" && !t.cards);
    const c = rows.reduce((a, r) => a + r.correct, 0);
    const n = rows.reduce((a, r) => a + r.total, 0);
    return { format, sessions: rows.length, correct: c, total: n, rate: n ? c / n : null };
  });

  const topicMap = new Map<string, { topicId: string; topicTitle: string; cards: boolean; direct: number[]; later: number[] }>();
  for (const t of timeline) {
    const e = topicMap.get(t.topicId) ?? { topicId: t.topicId, topicTitle: t.topicTitle, cards: t.cards, direct: [], later: [] };
    (t.kind === "now" ? e.direct : e.later).push(t.rate);
    topicMap.set(t.topicId, e);
  }

  const obs = observations();
  const comparisons = [...topicMap.values()].map((tp) => {
    const eligible = obs.filter((o) => o.eligible && o.topic === tp.topicId);
    const level = "A";
    let ranked: ReturnType<typeof rankFormats> = [];
    try {
      ranked = rankFormats(eligible, tp.topicId, level);
    } catch {
      ranked = [];
    }
    return {
      topicId: tp.topicId,
      topicTitle: tp.topicTitle,
      /** no format comparison possible */
      cards: tp.cards,
      validObservations: eligible.length,
      ranked,
      recommendation: measuredPreference(tp.topicId, level),
      directMean: tp.direct.length ? tp.direct.reduce((a, b) => a + b, 0) / tp.direct.length : null,
      laterMean: tp.later.length ? tp.later.reduce((a, b) => a + b, 0) / tp.later.length : null,
      directCount: tp.direct.length,
      laterCount: tp.later.length,
    };
  });

  const totalAttempts = ats.length;
  const assistedAttempts = ats.filter((a) => a.assisted).length;
  const helpKinds = ["hint", "solution", "evidence", "coach"].map((k) => ({ kind: k, count: helps.filter((h) => h.kind === k).length }));
  const confidenceRows = ats.filter((a) => a.confidence != null);
  const calibration = [1, 2, 3, 4, 5].map((c) => {
    const r = confidenceRows.filter((a) => a.confidence === c);
    return { confidence: c, n: r.length, rate: r.length ? r.filter((a) => a.correct).length / r.length : null };
  });

  return {
    timeline,
    byFormat,
    comparisons,
    observations: obs.map((o) => ({ ...o })),
    totals: {
      sessions: timeline.length,
      attempts: totalAttempts,
      correct: ats.filter((a) => a.correct).length,
      activeMs: ats.reduce((a, b) => a + b.elapsedMs, 0),
      assistedAttempts,
      validObservations: obs.filter((o) => o.eligible).length,
      containsExample: timeline.some((t) => t.example),
      containsSimulated: timeline.some((t) => t.simulated),
    },
    help: helpKinds,
    calibration,
  };
}
