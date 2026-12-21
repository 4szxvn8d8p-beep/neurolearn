import { describe, expect, it } from "vitest";
import { computeGame, dayNumber, levelFor, weekRhythm, weekday, weekOf, xpForLevel, XP, type GameInput } from "@/domain/gamification";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-23T12:00:00Z"); // Wednesday
const base: GameInput = {
  units: [],
  answers: 0,
  answersWithConfidence: 0,
  helpUsed: 0,
  profileTestDone: false,
  readyDocuments: 0,
  confirmedTopics: 0,
  now: NOW,
  tzOffsetMin: 0,
};
const unit = (ts: number, variant = "base", kind: "now" | "review" = "now") => ({ finishedAt: ts, kind, variant });

describe("gamification", () => {
  it("a new learner starts at level 1 with nothing earned", () => {
    const g = computeGame(base);
    expect(g.xp).toBe(0);
    expect(g.level).toMatchObject({ level: 1, key: "spark", from: 0, to: 100, progress: 0 });
    expect(g.earnedCount).toBe(0);
    expect(g.week).toMatchObject({ count: 0, goal: 3, done: false, weeksReached: 0, learnedToday: false });
  });

  it("level thresholds grow: 0, 100, 300, 600, 1000", () => {
    expect([1, 2, 3, 4, 5].map(xpForLevel)).toEqual([0, 100, 300, 600, 1000]);
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100).level).toBe(2);
    expect(levelFor(450)).toMatchObject({ level: 3, key: "synapse", progress: 0.5 });
    expect(levelFor(100_000).key).toBe("brain");
  });

  it("points only for learning: answers, units, reviews – not for material or the profile test", () => {
    const g = computeGame({ ...base, answers: 5, units: [unit(NOW), unit(NOW, "review", "review")], readyDocuments: 40, confirmedTopics: 40, profileTestDone: true });
    expect(g.xp).toBe(5 * XP.answer + XP.unit + XP.review);
  });

  it("help never costs points and earns a badge", () => {
    const without = computeGame({ ...base, answers: 5 });
    const withHelp = computeGame({ ...base, answers: 5, helpUsed: 3 });
    expect(withHelp.xp).toBe(without.xp);
    expect(withHelp.badges.find((b) => b.id === "curious")!.earned).toBe(true);
  });

  it("weeks start on Monday", () => {
    const mon = dayNumber(Date.parse("2026-12-21T10:00:00Z"), 0);
    const sun = dayNumber(Date.parse("2026-12-27T10:00:00Z"), 0);
    expect(weekday(mon)).toBe(0);
    expect(weekday(sun)).toBe(6);
    expect(weekOf(mon)).toBe(weekOf(sun));
    expect(weekOf(sun + 1)).toBe(weekOf(sun) + 1);
  });

  it("any 3 days in a week reach the weekly goal; several units on one day count as one day", () => {
    const mon = Date.parse("2026-12-21T10:00:00Z");
    const g = computeGame({ ...base, units: [unit(mon), unit(mon + 3600_000), unit(mon + 2 * DAY)] });
    expect(g.week.count).toBe(2);
    expect(g.week.days).toEqual([true, false, true, false, false, false, false]);
    expect(g.week.done).toBe(false);
    const g2 = computeGame({ ...base, units: [unit(mon), unit(mon + 2 * DAY), unit(NOW)] }); // Mon, Wed(=today)
    expect(g2.week.count).toBe(2);
    const g3 = computeGame({ ...base, units: [unit(mon), unit(mon + DAY), unit(NOW)] });
    expect(g3.week).toMatchObject({ count: 3, done: true, weeksReached: 1, learnedToday: true });
  });

  it("missed weeks are not punished: reached weeks count in total, not in a row", () => {
    const week = (w: number) => [0, 1, 2].map((d) => dayNumber(NOW, 0) - w * 7 - 9 + d);
    const days = new Set([...week(0), ...week(2), ...week(5), ...week(9)]); // with long gaps
    const r = weekRhythm(days, dayNumber(NOW, 0));
    expect(r.weeksReached).toBe(4);
  });

  it("uses the learner's time zone for days", () => {
    const lateEvening = Date.parse("2026-12-22T23:30:00Z"); // 00:30 on 23 Dec in Zurich (UTC+1)
    expect(dayNumber(lateEvening, 60)).toBe(dayNumber(NOW, 60));
    expect(dayNumber(lateEvening, 0)).toBe(dayNumber(NOW, 0) - 1);
  });

  it("learning from mistakes and trying again alone are badges", () => {
    const g = computeGame({ ...base, units: [unit(NOW, "contrast"), unit(NOW, "retry_unaided")] });
    expect(g.badges.filter((b) => b.earned).map((b) => b.id)).toEqual(expect.arrayContaining(["mistake_explorer", "solo", "first_steps"]));
  });
});
