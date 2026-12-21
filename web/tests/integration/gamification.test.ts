import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { useTempData } from "../helpers/env";
import { confirmedScaleTopic, rightAnswer, wrongAnswer } from "../helpers/flow";
import { createSession, requestHelp, submitAttempt } from "@/server/services/sessions";
import { gameState } from "@/server/services/gamification";
import { setTestClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { sessions } from "@/server/db/schema";
import { XP } from "@/domain/gamification";

let env: ReturnType<typeof useTempData>;
let clock = Date.parse("2026-12-22T15:00:00Z");
beforeEach(() => {
  env = useTempData();
  clock = Date.parse("2026-12-22T15:00:00Z");
  setTestClock(() => clock);
});
afterEach(() => {
  setTestClock(null);
  env.cleanup();
});


describe("game state from real activity", () => {
  it("counts material, answers, units and help – and ignores prepared example sessions", async () => {
    const { topic } = await confirmedScaleTopic();
    const before = gameState(60);
    // material earns badges, never points
    expect(before.xp).toBe(0);
    expect(before.badges.find((b) => b.id === "bookworm")!.earned).toBe(true);

    const s = createSession(topic.id, { kind: "now" });
    requestHelp(s.questions[0].id, "hint");
    for (const q of s.questions) {
      clock += 10_000;
      submitAttempt({ requestId: `r-${q.id}`, questionId: q.id, answer: q.position === 1 ? wrongAnswer(q.id) : rightAnswer(q.id), confidence: 3, elapsedMs: 9000 });
    }
    const after = gameState(60);
    expect(after.breakdown.answers).toBe(s.questions.length * XP.answer);
    expect(after.breakdown.units).toBe(XP.unit);
    expect(after.week).toMatchObject({ count: 1, learnedToday: true, done: false });
    expect(after.badges.find((b) => b.id === "curious")!.earned).toBe(true);
    expect(after.badges.find((b) => b.id === "first_steps")!.earned).toBe(true);

    // a prepared (example) session earns nothing
    getDb().update(sessions).set({ prepared: true }).where(eq(sessions.id, s.session.id)).run();
    const prepared = gameState(60);
    expect(prepared.breakdown.answers).toBe(0);
    expect(prepared.breakdown.units).toBe(0);
    expect(prepared.badges.find((b) => b.id === "curious")!.earned).toBe(false);
  });
});
