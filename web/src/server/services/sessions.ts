import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { getDb } from "../db/client";
import { attempts, chunks, decisions, documents, helpEvents, items, questions, reviews, sessions, topics, areas } from "../db/schema";
import { AppError, notFound } from "../errors";
import { newId } from "../ids";
import { isSimulated, now } from "../clock";
import {
  RULE_VERSION,
  alternativeFormat,
  decide,
  dueAt as computeDueAt,
  parseScaleFacts,
  reasonFor,
  mapUnitOf,
  scaleSet,
  verifyTask,
  type Action,
  type Format,
  type ScaleFacts,
  type ScaleTask,
  type Stage,
  type Variant,
} from "@/domain/learning";
import { getTopic, topicSourcesDetail } from "./topics";
import { scaleSentence } from "./coach";
import { pickItems, type ItemHistory } from "@/domain/practice/select";
import { latestStartFormat } from "./profile";
import { measuredPreference } from "./progress";

export type SessionRow = typeof sessions.$inferSelect;
type QuestionRow = typeof questions.$inferSelect;

const ACTION_TO_VARIANT: Record<Action, Variant> = {
  retry_unaided: "retry_unaided",
  contrast: "contrast",
  simplify: "simplify",
  switch_format: "switch_format",
  transfer: "transfer",
};

function topicFacts(topicId: string): { facts: ScaleFacts; chunkId: number; quote: string; documentId: string; documentName: string; pageNo: number } | null {
  const t = getTopic(topicId);
  if (!t.scaleDenominator) return null;
  for (const s of topicSourcesDetail(topicId)) {
    const f = parseScaleFacts(s.body).facts;
    // the template is only used if the confirmed source still states the same scale
    if (f && f.denominator === t.scaleDenominator) {
      return { facts: f, chunkId: s.chunkId, quote: scaleSentence(s.body, f), documentId: s.documentId, documentName: s.documentName, pageNo: s.pageNo };
    }
  }
  return null;
}

type Built = { kind: QuestionRow["kind"]; public: Record<string, unknown>; answer: Record<string, unknown>; solution: Record<string, unknown>; chunkId: number | null };

function buildScaleQuestions(topicId: string, variant: Variant, seed: number): { built: Built[]; facts: ScaleFacts } {
  const src = topicFacts(topicId);
  if (!src) throw new AppError("template_unverified", 409);
  const tasks: ScaleTask[] = scaleSet(src.facts, variant === "review" ? "base" : variant, seed);
  if (!tasks.every((t) => verifyTask(t, src.facts))) throw new AppError("template_unverified", 409);
  const source = { documentId: src.documentId, documentName: src.documentName, pageNo: src.pageNo, chunkId: src.chunkId };
  const built = tasks.slice(0, 5).map((t): Built => {
    const common = { kind: t.kind, key: t.key, promptKey: t.promptKey, params: t.params, source };
    const solution = { steps: t.steps, hintKey: t.hintKey, quote: src.quote, source };
    if (t.kind === "choice")
      return { kind: "choice", public: { ...common, options: t.options }, answer: t.answer, solution: { ...solution, misconceptions: t.misconceptions }, chunkId: src.chunkId };
    if (t.kind === "number") return { kind: "number", public: { ...common, unit: t.unit }, answer: t.answer, solution, chunkId: src.chunkId };
    return { kind: "match", public: { ...common, left: t.left, right: t.right }, answer: t.answer, solution, chunkId: src.chunkId };
  });
  return { built, facts: src.facts };
}

/** Last own answer per question card of a topic. */
function itemHistory(topicId: string): Map<string, ItemHistory> {
  const rows = getDb()
    .select({ pub: questions.public, correct: attempts.correct, assisted: attempts.assisted, at: attempts.createdAt })
    .from(attempts)
    .innerJoin(questions, eq(questions.id, attempts.questionId))
    .innerJoin(sessions, eq(sessions.id, questions.sessionId))
    .where(and(eq(sessions.topicId, topicId), eq(questions.kind, "item")))
    .orderBy(asc(attempts.createdAt))
    .all();
  const out = new Map<string, ItemHistory>();
  for (const r of rows) if (typeof r.pub.itemId === "string") out.set(r.pub.itemId, { lastAt: r.at, correct: r.correct, assisted: r.assisted });
  return out;
}

function buildItemQuestions(topicId: string, variant: Variant): Built[] {
  const db = getDb();
  const approved = db.select().from(items).where(and(eq(items.topicId, topicId), eq(items.status, "approved"))).orderBy(asc(items.createdAt)).all();
  if (!approved.length) throw new AppError("no_tasks", 409);
  const picked = pickItems(approved, itemHistory(topicId), variant);
  return picked.map((it) => {
    const c = db.select({ pageNo: chunks.pageNo, documentId: chunks.documentId, documentName: documents.originalName }).from(chunks).innerJoin(documents, eq(documents.id, chunks.documentId)).where(eq(chunks.id, it.chunkId)).get();
    const source = c ? { ...c, chunkId: it.chunkId } : null;
    return {
      kind: "item",
      public: { kind: "item", prompt: it.prompt, options: it.options.map((label, i) => ({ id: String(i), label })), source, itemId: it.id, itemOrigin: it.origin },
      answer: { index: it.answerIndex },
      solution: {
        steps: [],
        quote: it.quote,
        source,
        correctLabel: it.options[it.answerIndex],
        ...(it.origin === "cloze" ? { hintKey: "hint.firstLetter", hintParams: { letter: it.options[it.answerIndex].charAt(0).toUpperCase() } } : {}),
      },
      chunkId: it.chunkId,
    };
  });
}

/**
 * Starts a session (POST /topics/{id}/sessions). Questions are stored with a server-side
 * key; the response contains no solution. A review requires the origin unit.
 */
export function createSession(topicId: string, opts: { format?: Format; kind: "now" | "review"; variant?: Variant; previousId?: string }) {
  const topic = getTopic(topicId);
  if (topic.status !== "confirmed") throw new AppError("topic_not_confirmed", 409);
  const db = getDb();
  let originId: string | null = null;
  let format: Format | undefined = opts.format;
  let variant: Variant = opts.variant ?? "base";
  if (opts.kind === "review") {
    const r = db.select().from(reviews).where(eq(reviews.topicId, topicId)).get();
    if (!r) throw new AppError("no_review", 409);
    originId = r.originSessionId;
    const origin = db.select().from(sessions).where(eq(sessions.id, originId)).get();
    if (!origin) throw new AppError("origin_missing", 409);
    format = format ?? origin.format;
    variant = "review";
  }
  if (opts.previousId) {
    const prev = db.select().from(sessions).where(eq(sessions.id, opts.previousId)).get();
    if (!prev || prev.topicId !== topicId) throw new AppError("previous_mismatch", 409);
  }
  // question cards look the same in every format: a choice would only distort the format comparison
  format = topic.scaleDenominator ? (format ?? latestStartFormat() ?? "text") : "text";
  // 0 for the first unit of a topic (base set "4 cm" as in the mockup), new numbers afterwards
  const seed = db.select({ n: sql<number>`count(*)` }).from(sessions).where(eq(sessions.topicId, topicId)).get()?.n ?? 0;
  const built = topic.scaleDenominator ? buildScaleQuestions(topicId, variant, seed).built : buildItemQuestions(topicId, variant);
  const id = newId();
  const t = now();
  db.transaction((tx) => {
    tx.insert(sessions)
      .values({ id, topicId, format, level: topic.level, kind: opts.kind, variant, originId, previousId: opts.previousId ?? null, seed, simulated: isSimulated(), startedAt: t })
      .run();
    built.forEach((b, i) => {
      tx.insert(questions).values({ id: newId(), sessionId: id, position: i + 1, kind: b.kind, public: b.public, answer: b.answer, solution: b.solution, chunkId: b.chunkId }).run();
    });
  });
  return getSessionView(id);
}

export function getSessionRow(id: string): SessionRow {
  const s = getDb().select().from(sessions).where(eq(sessions.id, id)).get();
  if (!s) throw notFound("session_not_found");
  getTopic(s.topicId);
  return s;
}

/** Session payload for the browser. Unanswered questions never include the key. */
export function getSessionView(id: string) {
  const s = getSessionRow(id);
  const db = getDb();
  const topic = getTopic(s.topicId);
  const area = db.select().from(areas).where(eq(areas.id, topic.areaId)).get()!;
  const qs = db.select().from(questions).where(eq(questions.sessionId, id)).orderBy(asc(questions.position)).all();
  const ats = qs.length ? db.select().from(attempts).where(inArray(attempts.questionId, qs.map((q) => q.id))).all() : [];
  const helps = qs.length ? db.select().from(helpEvents).where(inArray(helpEvents.questionId, qs.map((q) => q.id))).all() : [];
  const facts = topic.scaleDenominator ? topicFacts(topic.id) : null;
  const decision = db.select().from(decisions).where(eq(decisions.sessionId, id)).get();
  return {
    session: {
      id: s.id,
      format: s.format,
      kind: s.kind,
      variant: s.variant,
      simulated: s.simulated,
      prepared: s.prepared,
      formatSwitched: s.formatSwitched,
      startedAt: s.startedAt,
      finishedAt: s.finishedAt,
      /** question cards instead of a calculation template: no format choice */
      cards: !topic.scaleDenominator,
      helpAllowed: s.variant !== "retry_unaided",
      previousId: s.previousId,
    },
    topic: { id: topic.id, title: topic.title, goal: topic.goal, origin: topic.origin },
    area: { id: area.id, title: area.title, kind: area.kind },
    facts: facts ? { denominator: facts.facts.denominator, map: mapUnitOf(facts.facts), source: { documentId: facts.documentId, documentName: facts.documentName, pageNo: facts.pageNo } } : null,
    questions: qs.map((q) => {
      const a = ats.find((x) => x.questionId === q.id);
      const usedHelp = helps.filter((h) => h.questionId === q.id).map((h) => h.kind);
      return {
        id: q.id,
        position: q.position,
        ...q.public,
        helpUsed: [...new Set(usedHelp)],
        attempt: a ? feedbackFor(q, a) : null,
      };
    }),
    round: decision ? roundView(s, decision) : null,
  };
}

function feedbackFor(q: QuestionRow, a: typeof attempts.$inferSelect) {
  const solution = q.solution as { misconceptions?: Record<string, string> } & Record<string, unknown>;
  const chosen = a.answer as Record<string, unknown>;
  const misconception = q.kind === "choice" && !a.correct ? solution.misconceptions?.[String(chosen.optionId)] ?? null : null;
  return {
    requestId: a.requestId,
    answer: a.answer,
    correct: a.correct,
    confidence: a.confidence,
    assisted: a.assisted,
    expected: q.answer,
    solution: { ...solution, misconceptions: undefined },
    misconception,
  };
}

function evaluate(q: QuestionRow, answer: Record<string, unknown>): boolean {
  const key = q.answer as Record<string, unknown>;
  switch (q.kind) {
    case "choice":
      return typeof answer.optionId === "string" && answer.optionId === key.optionId;
    case "number":
      return typeof answer.value === "number" && Math.abs(answer.value - Number(key.value)) < 1e-6;
    case "item":
      return typeof answer.index === "number" && answer.index === key.index;
    case "match": {
      const want = key.pairs as Record<string, string>;
      const got = answer.pairs as Record<string, string> | undefined;
      if (!got) return false;
      return Object.keys(want).length === Object.keys(got).length && Object.entries(want).every(([l, r]) => got[l] === r);
    }
  }
}

function shapeMatches(q: QuestionRow, answer: Record<string, unknown>): boolean {
  if (q.kind === "choice") return "optionId" in answer;
  if (q.kind === "number") return "value" in answer;
  if (q.kind === "item") return "index" in answer;
  return "pairs" in answer;
}

/**
 * Records help before an answer (POST /questions/{id}/help). Opening the solution or
 * the evidence in advance marks the attempt as assisted; learning can continue.
 */
export function requestHelp(questionId: string, kind: "hint" | "solution" | "evidence") {
  const db = getDb();
  const q = db.select().from(questions).where(eq(questions.id, questionId)).get();
  if (!q) throw notFound("question_not_found");
  const s = getSessionRow(q.sessionId);
  const answered = db.select().from(attempts).where(eq(attempts.questionId, questionId)).get();
  if (!answered) {
    if (s.variant === "retry_unaided") throw new AppError("help_disabled", 409);
    db.insert(helpEvents).values({ questionId, kind, createdAt: now() }).run();
  }
  const sol = q.solution as Record<string, unknown>;
  if (kind === "hint") return { kind, hintKey: sol.hintKey ?? "hint.generic", hintParams: sol.hintParams ?? {}, assisted: !answered };
  if (kind === "evidence") return { kind, quote: sol.quote, source: sol.source, assisted: !answered };
  return { kind, expected: q.answer, steps: sol.steps, correctLabel: sol.correctLabel ?? null, assisted: !answered };
}

export type AttemptInput = {
  requestId: string;
  questionId: string;
  answer: Record<string, unknown>;
  confidence?: number | null;
  elapsedMs: number;
};

/**
 * POST /attempts: grades exactly one question. Only the first submission counts.
 * Same requestId + same content returns the stored result; anything else is 409.
 * The last attempt writes attempt, session completion, decision and review in one
 * transaction (spec page 7).
 */
export function submitAttempt(input: AttemptInput) {
  const db = getDb();
  const q = db.select().from(questions).where(eq(questions.id, input.questionId)).get();
  if (!q) throw notFound("question_not_found");
  const s = getSessionRow(q.sessionId);
  if (!shapeMatches(q, input.answer)) throw new AppError("answer_shape", 400);

  const existing = db.select().from(attempts).where(eq(attempts.questionId, q.id)).get();
  if (existing) {
    const same = existing.requestId === input.requestId && JSON.stringify(existing.answer) === JSON.stringify(input.answer);
    if (!same) throw new AppError("already_answered", 409);
    return attemptResponse(q.id);
  }
  const reqUsed = db
    .select({ id: attempts.id })
    .from(attempts)
    .innerJoin(questions, eq(questions.id, attempts.questionId))
    .where(and(eq(attempts.requestId, input.requestId), eq(questions.sessionId, s.id)))
    .get();
  if (reqUsed) throw new AppError("request_reused", 409);
  if (s.finishedAt) throw new AppError("session_finished", 409);

  const correct = evaluate(q, input.answer);
  const t = now();
  const helped = db.select({ n: sql<number>`count(*)` }).from(helpEvents).where(eq(helpEvents.questionId, q.id)).get()!.n > 0;
  const all = db.select({ id: questions.id }).from(questions).where(eq(questions.sessionId, s.id)).all();

  db.transaction((tx) => {
    tx.insert(attempts)
      .values({ questionId: q.id, requestId: input.requestId, answer: input.answer, correct, elapsedMs: input.elapsedMs, confidence: input.confidence ?? null, assisted: helped, createdAt: t })
      .run();
    const answered = tx.select({ n: sql<number>`count(*)` }).from(attempts).where(inArray(attempts.questionId, all.map((x) => x.id))).get()!.n;
    if (answered < all.length) return;
    finishRound(tx as unknown as ReturnType<typeof getDb>, s, all.map((x) => x.id), t);
  });
  return attemptResponse(q.id);
}

function finishRound(tx: ReturnType<typeof getDb>, s: SessionRow, questionIds: string[], t: number) {
  const ats = tx.select().from(attempts).where(inArray(attempts.questionId, questionIds)).all();
  const correct = ats.filter((a) => a.correct).length;
  const confidentError = ats.some((a) => !a.correct && (a.confidence ?? 0) >= 4);
  const assisted = ats.some((a) => a.assisted);
  const review = tx.select().from(reviews).where(eq(reviews.topicId, s.topicId)).get();
  const stage = (s.kind === "review" && review ? review.stage : 0) as Stage;
  const round = { kind: s.kind, correct, total: ats.length, stage, confidentError, assisted };
  const d = decide(round);
  let reason: string = reasonFor(round);
  if (d.action === "switch_format" && !getTopic(s.topicId).scaleDenominator) {
    // question cards have only one format: repeat the open tasks instead
    d.action = "simplify";
    reason = "below_80_cards";
  }
  const due = computeDueAt(new Date(t), d.stage).getTime();
  const suggestedFormat = d.action === "switch_format" ? alternativeFormat(s.format, measuredPreference(s.topicId, s.level)) : null;
  tx.update(sessions).set({ finishedAt: t, assisted }).where(eq(sessions.id, s.id)).run();
  tx.insert(decisions)
    .values({ sessionId: s.id, action: d.action, reason, ruleVersion: RULE_VERSION, correct, total: ats.length, confidentError, assisted, stage: d.stage, dueAt: due, suggestedFormat, createdAt: t })
    .run();
  const originSessionId = s.kind === "review" && review ? review.originSessionId : s.id;
  if (review) {
    tx.update(reviews).set({ stage: d.stage, dueAt: due, overrideAt: null, originSessionId, updatedAt: t }).where(eq(reviews.id, review.id)).run();
  } else {
    tx.insert(reviews).values({ id: newId(), topicId: s.topicId, originSessionId, stage: d.stage, dueAt: due, overrideAt: null, updatedAt: t }).run();
  }
}

function attemptResponse(questionId: string) {
  const db = getDb();
  const q = db.select().from(questions).where(eq(questions.id, questionId)).get()!;
  const a = db.select().from(attempts).where(eq(attempts.questionId, questionId)).get()!;
  const s = getSessionRow(q.sessionId);
  const decision = db.select().from(decisions).where(eq(decisions.sessionId, s.id)).get();
  return { questionId, ...feedbackFor(q, a), round: decision ? roundView(s, decision) : null };
}

function roundView(s: SessionRow, d: typeof decisions.$inferSelect) {
  const db = getDb();
  // details for the explanation ("Warum diese Aufgabe?")
  const qs = db.select().from(questions).where(eq(questions.sessionId, s.id)).orderBy(asc(questions.position)).all();
  const ats = db.select().from(attempts).where(inArray(attempts.questionId, qs.map((q) => q.id))).all();
  const confidentWrong = qs
    .map((q) => ({ q, a: ats.find((a) => a.questionId === q.id) }))
    .filter((x) => x.a && !x.a.correct && (x.a.confidence ?? 0) >= 4)
    .map((x) => ({ questionId: x.q.id, position: x.q.position, question: x.q.public, answer: x.a!.answer, expected: x.q.answer, confidence: x.a!.confidence, solution: { ...(x.q.solution as object), misconceptions: undefined }, misconception: x.q.kind === "choice" ? (x.q.solution as { misconceptions?: Record<string, string> }).misconceptions?.[String((x.a!.answer as { optionId?: string }).optionId)] ?? null : null }));
  const review = db.select().from(reviews).where(eq(reviews.topicId, s.topicId)).get();
  return {
    nextAction: d.action as Action,
    reason: d.reason,
    ruleVersion: d.ruleVersion,
    correct: d.correct,
    total: d.total,
    confidentError: d.confidentError,
    assisted: d.assisted,
    stage: d.stage,
    dueAt: new Date(d.dueAt).toISOString(),
    reviewId: review?.id ?? null,
    effectiveDueAt: review ? new Date(review.overrideAt ?? review.dueAt).toISOString() : null,
    suggestedFormat: d.suggestedFormat,
    nextVariant: ACTION_TO_VARIANT[d.action as Action],
    confidentErrors: confidentWrong,
    countsForComparison: false,
  };
}

/** The learner may switch the format at any time; a switch after answering marks the round as mixed. */
export function switchFormat(sessionId: string, format: Format) {
  const s = getSessionRow(sessionId);
  if (s.finishedAt) throw new AppError("session_finished", 409);
  if (!getTopic(s.topicId).scaleDenominator) return getSessionView(s.id);
  const db = getDb();
  const qIds = db.select({ id: questions.id }).from(questions).where(eq(questions.sessionId, s.id)).all().map((q) => q.id);
  const anyAnswered = qIds.length ? !!db.select().from(attempts).where(inArray(attempts.questionId, qIds)).get() : false;
  db.update(sessions)
    .set({ format, formatSwitched: s.formatSwitched || (anyAnswered && format !== s.format) })
    .where(eq(sessions.id, s.id))
    .run();
  return getSessionView(s.id);
}

/** Most recent unfinished session (for "Weiterlernen"). */
export function openSession() {
  const db = getDb();
  return (
    db
      .select({ id: sessions.id, topicId: sessions.topicId, startedAt: sessions.startedAt })
      .from(sessions)
      .innerJoin(topics, eq(topics.id, sessions.topicId))
      .innerJoin(areas, eq(areas.id, topics.areaId))
      .where(and(sql`${sessions.finishedAt} is null`, eq(areas.state, "active")))
      .orderBy(desc(sessions.startedAt))
      .get() ?? null
  );
}

export function sessionHistory(limit = 30) {
  const db = getDb();
  return db
    .select({
      id: sessions.id,
      topicId: sessions.topicId,
      topicTitle: topics.title,
      areaId: areas.id,
      areaTitle: areas.title,
      format: sessions.format,
      kind: sessions.kind,
      variant: sessions.variant,
      simulated: sessions.simulated,
      prepared: sessions.prepared,
      assisted: sessions.assisted,
      startedAt: sessions.startedAt,
      finishedAt: sessions.finishedAt,
      correct: decisions.correct,
      total: decisions.total,
      action: decisions.action,
      isExample: areas.isExample,
    })
    .from(sessions)
    .innerJoin(decisions, eq(decisions.sessionId, sessions.id))
    .innerJoin(topics, eq(topics.id, sessions.topicId))
    .innerJoin(areas, eq(areas.id, topics.areaId))
    .where(and(isNotNull(sessions.finishedAt), eq(areas.state, "active")))
    .orderBy(desc(sessions.finishedAt))
    .limit(limit)
    .all();
}
