import { LEARN_ITEMS, RECALL_ITEMS, type TrialItem, type TrialPhase } from "./networks";

/**
 * Age bands chosen on the first start (owner decision 2026-12-21). Only the band is
 * stored, never a birth date. The band adapts the profile test (amount, time, number of
 * options, distraction task) and, for the youngest band, the wording and text size.
 * It says nothing about ability: everyone can change it at any time in the settings.
 */
export const AGE_GROUPS = ["junior", "middle", "senior"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

/** Runs from before age bands existed were taken with the "middle" settings. */
export const DEFAULT_AGE_GROUP: AgeGroup = "middle";

export function isAgeGroup(v: unknown): v is AgeGroup {
  return typeof v === "string" && (AGE_GROUPS as readonly string[]).includes(v);
}

export function ageGroupOrDefault(v: unknown): AgeGroup {
  return isAgeGroup(v) ? v : DEFAULT_AGE_GROUP;
}

export type TestPlan = {
  ageGroup: AgeGroup;
  /** direct questions per format, in this order */
  learnItems: readonly TrialItem[];
  /** questions after the break per format */
  recallItems: readonly TrialItem[];
  /** answer options per question (the right one included) */
  options: 3 | 4;
  /** reading time per world in seconds */
  learnSeconds: number;
  /** minimum length of the break before recall in seconds */
  pauseSeconds: number;
  /** distraction sums: small numbers, two-digit numbers, or with subtraction */
  math: "small" | "medium" | "mixed";
  /** whether the optional "how sure are you?" scale is shown as faces (1–5 stays the stored value) */
  faces: boolean;
};

const PLANS: Record<AgeGroup, TestPlan> = {
  // fewer, shorter questions, no "odd one out", three options, more reading time
  junior: {
    ageGroup: "junior",
    learnItems: ["second", "after_second", "branch_target"],
    recallItems: RECALL_ITEMS,
    options: 3,
    learnSeconds: 75,
    pauseSeconds: 25,
    math: "small",
    faces: true,
  },
  middle: {
    ageGroup: "middle",
    learnItems: LEARN_ITEMS,
    recallItems: RECALL_ITEMS,
    options: 4,
    learnSeconds: 60,
    pauseSeconds: 30,
    math: "medium",
    faces: false,
  },
  // same questions, less reading time and a longer, harder break: recall is more demanding
  senior: {
    ageGroup: "senior",
    learnItems: LEARN_ITEMS,
    recallItems: RECALL_ITEMS,
    options: 4,
    learnSeconds: 45,
    pauseSeconds: 40,
    math: "mixed",
    faces: false,
  },
};

export function testPlan(ageGroup: unknown): TestPlan {
  return PLANS[ageGroupOrDefault(ageGroup)];
}

export function planItems(plan: TestPlan, phase: TrialPhase): readonly TrialItem[] {
  return phase === "learn" ? plan.learnItems : plan.recallItems;
}

/** `worlds` = number of formats in the run: 3 without sound, 5 with audio and video. */
export function testQuestionCount(plan: TestPlan, worlds = 3): number {
  return worlds * (plan.learnItems.length + plan.recallItems.length);
}

/** Rough duration of the profile test in minutes (reading, about 12 s per question, break, survey). */
export function testMinutes(plan: TestPlan, worlds = 3): number {
  return Math.round((worlds * plan.learnSeconds + testQuestionCount(plan, worlds) * 12 + plan.pauseSeconds + 90) / 60);
}

/** Distraction sum for the break; deterministic per round so a re-render shows the same task. */
export function makeSum(seed: number, level: TestPlan["math"]) {
  let a: number;
  let b: number;
  let op: "+" | "-" = "+";
  if (level === "small") {
    a = 2 + ((seed * 7) % 8);
    b = 1 + ((seed * 5) % 8);
  } else if (level === "medium") {
    a = 4 + ((seed * 7) % 13);
    b = 3 + ((seed * 5) % 11);
  } else {
    a = 23 + ((seed * 17) % 61);
    b = 6 + ((seed * 11) % 29);
    op = seed % 2 ? "-" : "+";
    // subtraction always ends at 0 or above
    if (op === "-" && b > a) [a, b] = [b, a];
  }
  const r = op === "+" ? a + b : a - b;
  const options = [r, r + 1 + (seed % 3), r - 1 - (seed % 2)];
  const k = seed % 3;
  return { a, b, op, r, options: [...options.slice(k), ...options.slice(0, k)] };
}
