import { describe, expect, it } from "vitest";
import { AGE_GROUPS, makeSum, optionsFor, NETWORKS, correctAnswer, testMinutes, testPlan, testQuestionCount } from "@/domain/learning";

describe("age bands", () => {
  it("unknown or missing band falls back to the standard plan", () => {
    expect(testPlan(null).ageGroup).toBe("middle");
    expect(testPlan("adult").ageGroup).toBe("middle");
  });

  it("younger bands get fewer questions and more reading time, older less time and a longer break", () => {
    const [j, m, s] = AGE_GROUPS.map(testPlan);
    expect(testQuestionCount(j)).toBe(15);
    expect(testQuestionCount(m)).toBe(18);
    expect(testQuestionCount(s)).toBe(18);
    expect(j.learnSeconds).toBeGreaterThan(m.learnSeconds);
    expect(s.learnSeconds).toBeLessThan(m.learnSeconds);
    expect(s.pauseSeconds).toBeGreaterThan(m.pauseSeconds);
    expect(j.learnItems).not.toContain("odd_one");
    for (const p of [j, m, s]) expect(testMinutes(p)).toBeGreaterThanOrEqual(7);
  });

  it("three options still contain the right answer and are stable per seed", () => {
    for (const n of Object.values(NETWORKS)) {
      for (const item of ["second", "after_second", "branch_target", "start", "end"] as const) {
        const o = optionsFor(n, item, "seed", 3);
        expect(o).toHaveLength(3);
        expect(new Set(o).size).toBe(3);
        expect(o).toContain(correctAnswer(n, item));
        expect(optionsFor(n, item, "seed", 3)).toEqual(o);
      }
    }
  });

  it("distraction sums: small numbers for the youngest, subtraction for the oldest, never negative", () => {
    for (let seed = 1; seed < 60; seed++) {
      const small = makeSum(seed, "small");
      expect(small.op).toBe("+");
      expect(small.r).toBeLessThanOrEqual(20);
      const mixed = makeSum(seed, "mixed");
      expect(mixed.r).toBeGreaterThanOrEqual(0);
      for (const sum of [small, makeSum(seed, "medium"), mixed]) {
        expect(sum.options).toContain(sum.r);
        expect(new Set(sum.options).size).toBe(3);
      }
    }
    expect(Array.from({ length: 10 }, (_, i) => makeSum(i + 1, "mixed").op)).toContain("-");
  });
});
