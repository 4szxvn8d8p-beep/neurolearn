import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { useTempData } from "../helpers/env";
import { confirmedScaleTopic, rightAnswer, wrongAnswer } from "../helpers/flow";
import { createSession, getSessionView, requestHelp, submitAttempt, switchFormat } from "@/server/services/sessions";
import { listReviews, moveReview } from "@/server/services/reviews";
import { observations, progressStats } from "@/server/services/progress";
import { setTestClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { attempts, decisions, reviews, sessions } from "@/server/db/schema";
import { AppError } from "@/server/errors";

let env: ReturnType<typeof useTempData>;
beforeEach(() => (env = useTempData()));
afterEach(() => env.cleanup());

const H = 3600 * 1000;
let clock = Date.parse("2026-12-22T15:00:00Z");
const tick = (ms = 10_000) => (clock += ms);

beforeEach(() => {
  clock = Date.parse("2026-12-22T15:00:00Z");
  setTestClock(() => clock);
});

/** Answers all questions; `wrong` maps position → confidence of a wrong answer. */
function playRound(sessionId: string, wrong: Record<number, number | null> = {}) {
  const view = getSessionView(sessionId);
  let last: ReturnType<typeof submitAttempt> | null = null;
  for (const q of view.questions) {
    tick();
    const isWrong = q.position in wrong;
    last = submitAttempt({
      requestId: `r-${q.id}`,
      questionId: q.id,
      answer: isWrong ? wrongAnswer(q.id) : rightAnswer(q.id),
      confidence: isWrong ? wrong[q.position] : 3,
      elapsedMs: 12_000,
    });
  }
  return last!.round!;
}

describe("learning round (Auftrag 09)", () => {
  it("the payload before answering contains no solution key", async () => {
    const { topic } = await confirmedScaleTopic();
    const view = createSession(topic.id, { kind: "now", format: "diagram" });
    expect(view.questions).toHaveLength(5);
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/"answer"|"optionId"|"pairs"|"steps"|"quote"|misconception/);
    expect(view.facts).toMatchObject({ denominator: 25000, map: { unit: "cm", per: 250, ground: "m" }, source: { pageNo: 1 } });
    // the reference to the source is shown, the quote only after the answer
    expect(view.questions[0]).toMatchObject({ source: { documentName: "Massstab.pdf", pageNo: 1 } });
  });

  it("a double click creates one attempt; another payload is 409", async () => {
    const { topic } = await confirmedScaleTopic();
    const view = createSession(topic.id, { kind: "now" });
    const q = view.questions[0];
    const body = { requestId: "r1", questionId: q.id, answer: rightAnswer(q.id), confidence: 4, elapsedMs: 5000 };
    const a = submitAttempt(body);
    const b = submitAttempt(body);
    expect(b).toEqual(a);
    expect(getDb().select().from(attempts).where(eq(attempts.questionId, q.id)).all()).toHaveLength(1);
    expect(() => submitAttempt({ ...body, requestId: "r2", answer: wrongAnswer(q.id) })).toThrow(AppError);
  });

  it("opening the solution before answering sets assisted (T06)", async () => {
    const { topic } = await confirmedScaleTopic();
    const view = createSession(topic.id, { kind: "now" });
    const sol = requestHelp(view.questions[0].id, "solution");
    expect(sol.assisted).toBe(true);
    const round = playRound(view.session.id);
    expect(round.assisted).toBe(true);
    expect(round.nextAction).toBe("retry_unaided");
    // follow-up offers a new task without help
    const next = createSession(topic.id, { kind: "now", variant: round.nextVariant, previousId: view.session.id });
    expect(next.session.helpAllowed).toBe(false);
    expect(next.questions[0].id).not.toBe(view.questions[0].id);
    expect(() => requestHelp(next.questions[0].id, "hint")).toThrow(AppError);
  });

  it("T05: 4 of 5 with an unsure error → transfer, with confidence 5 → contrast, both 1 day", async () => {
    const { topic } = await confirmedScaleTopic();
    const r1 = playRound(createSession(topic.id, { kind: "now" }).session.id, { 1: 2 });
    expect(r1).toMatchObject({ nextAction: "transfer", reason: "at_least_80", stage: 0, correct: 4, total: 5 });
    const s2 = createSession(topic.id, { kind: "now" }).session.id;
    const r2 = playRound(s2, { 1: 5 });
    expect(r2).toMatchObject({ nextAction: "contrast", reason: "confident_error", stage: 0 });
    expect(Date.parse(r1.dueAt) - Date.parse("2026-12-22T15:00:00Z")).toBeGreaterThan(23 * H);
    expect(Date.parse(r2.dueAt) - clock).toBe(24 * H);
    // the contrast details name the chosen wrong value and the correct one
    expect(r2.confidentErrors[0]).toMatchObject({ position: 1, confidence: 5 });
    expect(r2.confidentErrors[0].misconception).toBeTruthy();
  });

  it("other score bands: simplify below 50 %, switch_format below 80 % with an alternative format", async () => {
    const { topic } = await confirmedScaleTopic();
    expect(playRound(createSession(topic.id, { kind: "now" }).session.id, { 1: 1, 2: 1, 3: 1 }).nextAction).toBe("simplify");
    const r = playRound(createSession(topic.id, { kind: "now", format: "text" }).session.id, { 1: 1, 2: null });
    expect(r.nextAction).toBe("switch_format");
    expect(r.suggestedFormat).not.toBe("text");
  });

  it("writes completion, decision and review atomically on the last attempt", async () => {
    const { topic } = await confirmedScaleTopic();
    const view = createSession(topic.id, { kind: "now" });
    const db = getDb();
    for (const q of view.questions.slice(0, 4)) submitAttempt({ requestId: q.id, questionId: q.id, answer: rightAnswer(q.id), elapsedMs: 1000 });
    expect(db.select().from(decisions).all()).toHaveLength(0);
    expect(db.select().from(reviews).all()).toHaveLength(0);
    const last = view.questions[4];
    submitAttempt({ requestId: last.id, questionId: last.id, answer: rightAnswer(last.id), elapsedMs: 1000 });
    expect(db.select().from(sessions).where(eq(sessions.id, view.session.id)).get()!.finishedAt).toBeTruthy();
    expect(db.select().from(decisions).all()).toHaveLength(1);
    expect(db.select().from(reviews).all()).toHaveLength(1);
  });
});

describe("reviews (Auftrag 10, T07, T08)", () => {
  it("intervals 1, 3 and 7 days with a test clock; other results reset to stage 0", async () => {
    const { topic } = await confirmedScaleTopic();
    playRound(createSession(topic.id, { kind: "now", format: "diagram" }).session.id);
    let r = listReviews()[0];
    expect(r.stage).toBe(0);
    const days = (iso: string) => Math.round((Date.parse(iso) - clock) / (24 * H));
    expect(days(r.dueAt)).toBe(1);
    clock += 25 * H;
    const rv1 = playRound(createSession(topic.id, { kind: "review" }).session.id);
    expect(rv1).toMatchObject({ nextAction: "transfer", stage: 1 });
    expect(days(rv1.dueAt)).toBe(3);
    clock += 3 * 24 * H;
    const rv2 = playRound(createSession(topic.id, { kind: "review" }).session.id);
    expect(rv2.stage).toBe(2);
    expect(days(rv2.dueAt)).toBe(7);
    clock += 7 * 24 * H;
    expect(playRound(createSession(topic.id, { kind: "review" }).session.id).stage).toBe(2);
    clock += 7 * 24 * H;
    const down = playRound(createSession(topic.id, { kind: "review" }).session.id, { 1: 1, 2: 1 });
    expect(down).toMatchObject({ nextAction: "switch_format", stage: 0 });
    r = listReviews()[0];
    expect(days(r.dueAt)).toBe(1);
  });

  it("T07: duplicate last answer, one moved date, all kept after restart", async () => {
    const { topic } = await confirmedScaleTopic();
    const view = createSession(topic.id, { kind: "now" });
    playRound(view.session.id);
    const lastQ = view.questions.at(-1)!;
    const again = submitAttempt({ requestId: `r-${lastQ.id}`, questionId: lastQ.id, answer: rightAnswer(lastQ.id), confidence: 3, elapsedMs: 12_000 });
    expect(again.round).toBeTruthy();
    const r = listReviews()[0];
    const target = new Date(clock + 3 * 24 * H).toISOString();
    moveReview(r.id, target);
    env.restart();
    const db = getDb();
    expect(db.select().from(attempts).where(eq(attempts.questionId, lastQ.id)).all()).toHaveLength(1);
    expect(db.select().from(decisions).all()).toHaveLength(1);
    const after = listReviews();
    expect(after).toHaveLength(1);
    expect(after[0].overrideAt).toBe(target);
    expect(after[0].effectiveDueAt).toBe(target);
    // the manual date stays until the next completion
    clock += 4 * 24 * H;
    playRound(createSession(topic.id, { kind: "review" }).session.id);
    expect(listReviews()[0].overrideAt).toBeNull();
  });

  it("T08: only the real free first review after 25 h qualifies; simulated 25 h does not", async () => {
    const { topic } = await confirmedScaleTopic();
    playRound(createSession(topic.id, { kind: "now", format: "diagram" }).session.id);
    clock += 25 * H;
    playRound(createSession(topic.id, { kind: "review" }).session.id);
    let obs = observations();
    expect(obs).toHaveLength(1);
    expect(obs[0]).toMatchObject({ eligible: true, reason: "ok", format: "diagram", retained: 1 });

    // second origin, this time with simulated time (demo clock)
    playRound(createSession(topic.id, { kind: "now", format: "text" }).session.id);
    const { setClockOffset } = await import("@/server/clock");
    process.env.NEUROLEARN_MODE = "demo";
    setClockOffset(25 * H);
    playRound(createSession(topic.id, { kind: "review" }).session.id);
    setClockOffset(0);
    process.env.NEUROLEARN_MODE = "test";
    obs = observations();
    const simulated = obs.find((o) => o.format === "text")!;
    expect(simulated.eligible).toBe(false);
    expect(simulated.reason).toBe("simulated_time");
    expect(progressStats().totals.validObservations).toBe(1);
  });

  it("a format switch after answering marks the round as mixed", async () => {
    const { topic } = await confirmedScaleTopic();
    playRound(createSession(topic.id, { kind: "now", format: "diagram" }).session.id);
    clock += 25 * H;
    const rv = createSession(topic.id, { kind: "review" });
    const q = rv.questions[0];
    submitAttempt({ requestId: "x", questionId: q.id, answer: rightAnswer(q.id), elapsedMs: 1000 });
    switchFormat(rv.session.id, "text");
    for (const q2 of rv.questions.slice(1)) submitAttempt({ requestId: q2.id, questionId: q2.id, answer: rightAnswer(q2.id), elapsedMs: 1000 });
    expect(observations()[0]).toMatchObject({ eligible: false, reason: "mixed_format" });
  });
});
