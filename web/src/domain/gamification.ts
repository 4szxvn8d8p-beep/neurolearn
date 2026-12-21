/**
 * Gamification rules (pure, no I/O).
 *
 * Fairness principles:
 * - Points come only from learning itself (answering, finishing units and
 *   reviews). Right or wrong, with or without help: the same points. Using
 *   help never costs anything, so nobody is pushed to hide help-seeking and
 *   the measured learning data stays honest.
 * - No points for uploads or topics: having more material is not merit.
 * - No daily streak that breaks after one missed day. Instead a weekly goal
 *   of a few learning days, on any days; missed weeks are not punished and
 *   reached weeks are counted in total, not in a row.
 * - No ranking against others. Prepared example data never earns anything.
 */

export const XP = {
  answer: 5,
  unit: 20,
  review: 30,
} as const;

export type FinishedUnit = {
  finishedAt: number;
  kind: "now" | "review";
  variant: string;
};

export type GameInput = {
  units: FinishedUnit[];
  answers: number;
  answersWithConfidence: number;
  helpUsed: number;
  profileTestDone: boolean;
  readyDocuments: number;
  confirmedTopics: number;
  now: number;
  /** minutes east of UTC, as the browser reports (-getTimezoneOffset()) */
  tzOffsetMin: number;
};

export const LEVEL_KEYS = ["spark", "signal", "synapse", "network", "flash", "brain"] as const;
export type LevelKey = (typeof LEVEL_KEYS)[number];

/** XP needed to reach level n (1-based): 0, 100, 300, 600, 1000, 1500, … */
export function xpForLevel(n: number): number {
  return 50 * n * (n - 1);
}

export function levelFor(xp: number) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return {
    level,
    key: LEVEL_KEYS[Math.min(level, LEVEL_KEYS.length) - 1],
    from,
    to,
    progress: (xp - from) / (to - from),
  };
}

const DAY = 24 * 60 * 60 * 1000;

/** Local calendar day number for a UTC timestamp. */
export function dayNumber(ts: number, tzOffsetMin: number): number {
  return Math.floor((ts + tzOffsetMin * 60_000) / DAY);
}

/** Week index with weeks starting on Monday (day 0 = Thursday 1 Jan 1970). */
export function weekOf(day: number): number {
  return Math.floor((day + 3) / 7);
}

/** 0 = Monday … 6 = Sunday */
export function weekday(day: number): number {
  return (((day + 3) % 7) + 7) % 7;
}

/** Learning days per week needed for the weekly goal. */
export const WEEKLY_GOAL = 3;

export function weekRhythm(days: Set<number>, today: number) {
  const thisWeek = weekOf(today);
  const week = Array.from({ length: 7 }, () => false);
  const perWeek = new Map<number, number>();
  for (const d of days) {
    const w = weekOf(d);
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
    if (w === thisWeek) week[weekday(d)] = true;
  }
  const count = week.filter(Boolean).length;
  return {
    days: week,
    todayIndex: weekday(today),
    count,
    goal: WEEKLY_GOAL,
    done: count >= WEEKLY_GOAL,
    /** weeks that reached the goal, in total – they need not be consecutive */
    weeksReached: [...perWeek.values()].filter((n) => n >= WEEKLY_GOAL).length,
    learnedToday: week[weekday(today)],
  };
}

export type BadgeId =
  | "first_steps"
  | "profile_explorer"
  | "bookworm"
  | "curious"
  | "mistake_explorer"
  | "solo"
  | "honest"
  | "review_hero"
  | "topic_collector"
  | "week_goal"
  | "rhythm_4"
  | "tasks_50";

export type Badge = { id: BadgeId; earned: boolean; current: number; target: number };

export function computeGame(input: GameInput) {
  const reviewsDone = input.units.filter((u) => u.kind === "review").length;
  const unitsNow = input.units.length - reviewsDone;

  const breakdown = {
    answers: input.answers * XP.answer,
    units: unitsNow * XP.unit,
    reviews: reviewsDone * XP.review,
  };
  const xp = breakdown.answers + breakdown.units + breakdown.reviews;

  const today = dayNumber(input.now, input.tzOffsetMin);
  const days = new Set(input.units.map((u) => dayNumber(u.finishedAt, input.tzOffsetMin)));
  const week = weekRhythm(days, today);

  const b = (id: BadgeId, current: number, target: number): Badge => ({
    id,
    current: Math.min(current, target),
    target,
    earned: current >= target,
  });
  const badges: Badge[] = [
    b("first_steps", input.units.length, 1),
    b("profile_explorer", input.profileTestDone ? 1 : 0, 1),
    b("bookworm", input.readyDocuments, 1),
    b("curious", input.helpUsed, 1),
    b("mistake_explorer", input.units.filter((u) => u.variant === "contrast").length, 1),
    b("solo", input.units.filter((u) => u.variant === "retry_unaided").length, 1),
    b("honest", input.answersWithConfidence, 10),
    b("review_hero", reviewsDone, 3),
    b("topic_collector", input.confirmedTopics, 3),
    b("week_goal", week.weeksReached, 1),
    b("rhythm_4", week.weeksReached, 4),
    b("tasks_50", input.answers, 50),
  ];

  return {
    xp,
    breakdown,
    level: levelFor(xp),
    week,
    badges,
    earnedCount: badges.filter((x) => x.earned).length,
  };
}

export type GameState = ReturnType<typeof computeGame>;
