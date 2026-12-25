import { BASE_FORMATS, FORMATS, type Format } from "./decision";

export type NetworkId = "m1" | "m2" | "m3" | "m4" | "m5";
export type Theme = "trail" | "parcel" | "signal" | "space" | "treasure";

export type Network = {
  id: NetworkId;
  theme: Theme;
  route: [string, string, string, string];
  branch: string;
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

export const LEARN_ITEMS = ["second", "after_second", "branch_target", "odd_one"] as const;
export const RECALL_ITEMS = ["start", "end"] as const;
export type TrialItem = (typeof LEARN_ITEMS)[number] | (typeof RECALL_ITEMS)[number];
export type TrialPhase = "learn" | "recall";

export const QUESTIONS_PER_FORMAT = LEARN_ITEMS.length;
export const RECALL_PER_FORMAT = RECALL_ITEMS.length;
export const LEGACY_QUESTIONS_PER_FORMAT = 2;

export function isNetworkId(v: unknown): v is NetworkId {
  return typeof v === "string" && (NETWORK_IDS as string[]).includes(v);
}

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
  options: string[];
};

export const TEST_MODES = ["sound", "silent"] as const;
export type TestMode = (typeof TEST_MODES)[number];

export function formatsForMode(mode: TestMode): readonly Format[] {
  return mode === "sound" ? FORMATS : BASE_FORMATS;
}

export function assignmentForRun(runIndex: number, mode: TestMode = "silent"): { order: Format[]; networkFor: Partial<Record<Format, NetworkId>> } {
  const formats = formatsForMode(mode);
  const n = formats.length;
  const k = ((runIndex % n) + n) % n;
  const order = [...formats.slice(k), ...formats.slice(0, k)];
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

export function optionsFor(network: Network, item: TrialItem, seed: string, count: 3 | 4 = 4): string[] {
  const answer = correctAnswer(network, item);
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
