import { BASE_FORMATS, FORMATS, type Format } from "./decision";

/**
 * Learning material for the profile test: five fictitious "worlds" with the same
 * structure (a route of four stops plus one branch from the second stop), so the
 * formats are compared on equally hard content. Only the theme differs, which keeps
 * the test varied. Stop names are i18n keys (station.<key>), so the language can
 * change without changing what was stored.
 *
 * Version 2 (owner decision 2026-12-21): 4 direct questions and 2 recall questions
 * per format instead of 2 + 1. Runs from version 1 used the ids n1–n3 and stay
 * readable through LEGACY_QUESTIONS_PER_FORMAT.
 *
 * Owner decision 2026-12-25: audio and video are tried out as well, so there are two
 * more worlds. Without sound the test uses the first three worlds and base formats.
 */
export type NetworkId = "m1" | "m2" | "m3" | "m4" | "m5";
export type Theme = "trail" | "parcel" | "signal" | "space" | "treasure";

export type Network = {
  id: NetworkId;
  theme: Theme;
  /** main route in order: start -> second -> third -> end */
  route: [string, string, string, string];
  /** branch from the second stop */
  branch: string;
  /** stops that never appear in the material (options and the "odd one" question) */
  distractors: [string, string];
};

export const NETWORKS: Record<NetworkId, Network> = {
  m1: { id: "m1", theme: "trail", route: ["gate", "lake", "bridge", "tower"], branch: "farm", distractors: ["mill", "hill"] },
  m2: { id: "m2", theme: "parcel", route: ["depot", "sorting", "harbour", "door"], branch: "locker", distractors: ["airport", "kiosk"] },
  m3: { id: "m3", theme: "signal", route: ["eye", "spark", "wave", "arm"], branch: "memory", distractors: ["ear", "battery"] },
  m4: { id: "m4", theme: "space", route: ["launchpad", "moonbase", "orbit", "planet"], branch: "comet", distractors: ["satellite", "crater"] },
  m5: { id: "m5", theme: "treasure", route: ["beach", "cave", "palms", "volcano"], branch: "wreck", distractors: ["lighthouse", "jungle"] },
};

export const NETWORK_IDS: NetworkId[] = ["m1", "m2", "m3", "m4", "m5"];

/**
 * Question order matters: a question text may name a stop only after that stop was
 * the answer of an earlier question, and recall questions name no stop at all.
 */
export const LEARN_ITEMS = ["second", "after_second", "branch_target", "odd_one"] as const;
export const RECALL_ITEMS = ["start", "end"] as const;
export type TrialItem = (typeof LEARN_ITEMS)[number] | (typeof RECALL_ITEMS)[number];
export type TrialPhase = "learn" | "recall";

export const QUESTIONS_PER_FORMAT = LEARN_ITEMS.length;
export const RECALL_PER_FORMAT = RECALL_ITEMS.length;
/** Direct questions per format in version-1 runs (ids n1–n3). */
export const LEGACY_QUESTIONS_PER_FORMAT = 2;

export function isNetworkId(v: unknown): v is NetworkId {
  return typeof v === "string" && (NETWORK_IDS as string[]).includes(v);
}

/** True when a stored run uses the current material set. */
export function isCurrentAssignment(assignment: Record<string, string>): boolean {
  return Object.values(assignment).every(isNetworkId);
}

export function itemsFor(phase: TrialPhase): readonly TrialItem[] {
  return phase === "learn" ? LEARN_ITEMS : RECALL_ITEMS;
}

export type ProfileQuestion = {
  network: NetworkId;
  item: TrialItem;
  phase: TrialPhase;
  /** option keys: 4, or 3 for the youngest age band */
  options: string[];
};

/** "sound" = all formats, "silent" = without audio and video (no headphones, no hearing, less time). */
export const TEST_MODES = ["sound", "silent"] as const;
export type TestMode = (typeof TEST_MODES)[number];

export function formatsForMode(mode: TestMode): readonly Format[] {
  return mode === "sound" ? FORMATS : BASE_FORMATS;
}

/** Latin square: run index rotates both the assignment of materials to formats and the order. */
export function assignmentForRun(runIndex: number, mode: TestMode = "silent"): { order: Format[]; networkFor: Partial<Record<Format, NetworkId>> } {
  const formats = formatsForMode(mode);
  const n = formats.length;
  const k = ((runIndex % n) + n) % n;
  const order = [...formats.slice(k), ...formats.slice(0, k)];
  // shift material assignment by a different step so pairs vary independently of order
  const shift = (Math.floor(runIndex / n) + k) % n;
  const networkFor: Partial<Record<Format, NetworkId>> = {};
  formats.forEach((f, i) => {
    networkFor[f] = NETWORK_IDS[(i + shift) % n];
  });
  return { order, networkFor };
}

export function correctAnswer(network: Network, item: TrialItem): string {
  switch (item) {
    case "second":
      return network.route[1];
    case "after_second":
      return network.route[2];
    case "branch_target":
      return network.branch;
    case "odd_one":
      return network.distractors[0];
    case "start":
      return network.route[0];
    case "end":
      return network.route[3];
  }
}

/**
 * Deterministic option order derived from a seed (the run id), so a reload shows the same options.
 * `count` is 4 by default and 3 for the youngest age band.
 */
export function optionsFor(network: Network, item: TrialItem, seed: string, count: 3 | 4 = 4): string[] {
  const answer = correctAnswer(network, item);
  // "odd one out": exactly one option is not part of the material
  const pool = item === "odd_one" ? [...network.route, network.branch] : [...network.route, network.branch, ...network.distractors];
  const others = pool.filter((s) => s !== answer);
  const picked = rotate(others, hash(seed + network.id + item)).slice(0, count - 1);
  return rotate([answer, ...picked], hash(item + seed));
}

export function questionsFor(
  networkId: NetworkId,
  phase: TrialPhase,
  seed: string,
  items: readonly TrialItem[] = itemsFor(phase),
  count: 3 | 4 = 4,
): ProfileQuestion[] {
  const n = NETWORKS[networkId];
  return items.map((item) => ({ network: networkId, item, phase, options: optionsFor(n, item, seed, count) }));
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function rotate<T>(arr: T[], by: number): T[] {
  const k = by % arr.length;
  return [...arr.slice(k), ...arr.slice(0, k)];
}
