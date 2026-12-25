import { LEARN_ITEMS, RECALL_ITEMS, type TrialItem, type TrialPhase } from "./networks";

export const AGE_GROUPS = ["junior", "middle", "senior"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export const DEFAULT_AGE_GROUP: AgeGroup = "middle";

export function isAgeGroup(v: unknown): v is AgeGroup {
  return typeof v === "string" && (AGE_GROUPS as readonly string[]).includes(v);
}

export function ageGroupOrDefault(v: unknown): AgeGroup {
  return isAgeGroup(v) ? v : DEFAULT_AGE_GROUP;
}

export type TestPlan = {
  ageGroup: AgeGroup;
  learnItems: readonly TrialItem[];
  recallItems: readonly TrialItem[];
  options: 3 | 4;
  learnSeconds: number;
  pauseSeconds: number;
  math: "small" | "medium" | "mixed";
  faces: boolean;
};

const PLANS: Record<AgeGroup, TestPlan> = {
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

export function testQuestionCount(plan: TestPlan, worlds = 3): number {
  return worlds * (plan.learnItems.length + plan.recallItems.length);
}

export function testMinutes(plan: TestPlan, worlds = 3): number {
  return Math.round((worlds * plan.learnSeconds + testQuestionCount(plan, worlds) * 12 + plan.pauseSeconds + 90) / 60);
}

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
    if (op === "-" && b > a) [a, b] = [b, a];
  }
  const r = op === "+" ? a + b : a - b;
  const options = [r, r + 1 + (seed % 3), r - 1 - (seed % 2)];
  const k = seed % 3;
  return { a, b, op, r, options: [...options.slice(k), ...options.slice(0, k)] };
}
