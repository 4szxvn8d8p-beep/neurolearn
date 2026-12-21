/**
 * Verified calculation template for map scales (spec page 9: "Verwende für Zahlen und
 * Einheiten eine geprüfte Rechenvorlage"). Every number in a generated task is derived
 * from the scale denominator that was read from a confirmed source passage.
 */

export type Unit = "cm" | "m" | "km";

export type ScaleFacts = {
  /** e.g. 25000 for "Massstab 1 : 25 000" */
  denominator: number;
  /** meters in nature for 1 cm on the map */
  metersPerCm: number;
};

const NUM = String.raw`(\d{1,3}(?:[ \u00a0\u202f'’.,]\d{3})+|\d+)`;

export function parseNumber(raw: string): number {
  return Number(raw.replace(/[ \u00a0\u202f'’.,]/g, ""));
}

/**
 * Reads a scale from source text. Returns null if no scale is found or if the
 * text states a per-centimeter value that contradicts the ratio.
 */
export function parseScaleFacts(text: string): { facts: ScaleFacts | null; warning?: "inconsistent" } {
  const ratio = new RegExp(String.raw`(?:massstab|maßstab|scale|échelle|echelle)\s*:?\s*1\s*:\s*` + NUM, "i").exec(text);
  if (!ratio) return { facts: null };
  const denominator = parseNumber(ratio[1]);
  if (!Number.isFinite(denominator) || denominator < 100 || denominator > 10_000_000) return { facts: null };
  const metersPerCm = denominator / 100;
  // optional cross-check: "1 cm ... entspricht 250 Metern" / "1 cm = 250 m"
  const stated = new RegExp(String.raw`(?:ein|1)\s*(?:zentimeter|cm|centimet(?:er|re|ro)s?)[^.\n]{0,60}?` + NUM + String.raw`\s*(?:metern|meter|m\b|metres|meters|mètres)`, "i").exec(text);
  if (stated) {
    const v = parseNumber(stated[1]);
    if (v !== metersPerCm && v !== denominator) return { facts: null, warning: "inconsistent" };
  }
  return { facts: { denominator, metersPerCm } };
}

export function toMeters(value: number, unit: Unit): number {
  return unit === "km" ? value * 1000 : unit === "cm" ? value / 100 : value;
}

/** Map centimeters -> nature meters */
export function mapCmToMeters(cm: number, f: ScaleFacts): number {
  return round(cm * f.metersPerCm);
}

/** Nature distance -> map centimeters */
export function natureToMapCm(value: number, unit: Unit, f: ScaleFacts): number {
  return round(toMeters(value, unit) / f.metersPerCm);
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export type Quantity = { value: number; unit: Unit };
export type Step = { key: string; params: Record<string, number | string> };

export type ChoiceOption = { id: string; value: number; unit: Unit };
export type MatchSide = { id: string; value: number; unit: Unit };

export type ScaleTask =
  | {
      kind: "choice";
      key: string;
      promptKey: string;
      params: Record<string, number | string>;
      options: ChoiceOption[];
      answer: { optionId: string };
      /** misconception i18n key per wrong option */
      misconceptions: Record<string, string>;
      steps: Step[];
      hintKey: string;
    }
  | {
      kind: "number";
      key: string;
      promptKey: string;
      params: Record<string, number | string>;
      unit: Unit;
      answer: { value: number };
      steps: Step[];
      hintKey: string;
    }
  | {
      kind: "match";
      key: string;
      promptKey: string;
      params: Record<string, number | string>;
      left: MatchSide[];
      right: MatchSide[];
      answer: { pairs: Record<string, string> };
      steps: Step[];
      hintKey: string;
    };

export type Variant = "base" | "contrast" | "simplify" | "transfer" | "retry_unaided" | "switch_format" | "review";

/** Distances used per round. Index = seed modulo length, so follow-up rounds get new numbers. */
const BASE_SETS = [
  { a: 4, back: 500, b: 3, m: [1, 2, 6], c: 7 },
  { a: 5, back: 750, b: 2, m: [1, 3, 8], c: 6 },
  { a: 6, back: 1000, b: 3, m: [2, 4, 5], c: 9 },
  { a: 8, back: 250, b: 5, m: [1, 4, 7], c: 3 },
];

export function scaleSet(f: ScaleFacts, variant: Variant, seed: number): ScaleTask[] {
  const s = BASE_SETS[Math.abs(seed) % BASE_SETS.length];
  const k = f.metersPerCm;
  // reverse distances are defined as multiples of the per-cm value so results stay whole numbers
  const back = (mult: number) => mult * k;
  switch (variant) {
    case "simplify":
      return [
        cmToMetersNumber(f, 1, "simplify-1"),
        cmToMetersChoice(f, 2, "simplify-2"),
        cmToMetersNumber(f, 3, "simplify-3"),
      ];
    case "transfer":
      return [
        metersToCmNumber(f, back(s.b + 3), "m", "transfer-1"),
        cmToKmNumber(f, s.a * 2, "transfer-2"),
        metersToCmNumber(f, back(s.c + 1) / 1000, "km", "transfer-3"),
        matchTask(f, s.m.map((x) => x + 1), "transfer-4"),
        cmToMetersChoice(f, s.c + 2, "transfer-5"),
      ];
    default:
      return [
        cmToMetersChoice(f, s.a, `${variant}-1`),
        metersToCmNumber(f, back(s.back / 250), "m", `${variant}-2`),
        cmToMetersChoice(f, s.b, `${variant}-3`),
        matchTask(f, s.m, `${variant}-4`),
        cmToMetersNumber(f, s.c, `${variant}-5`),
      ];
  }
}

function cmToMetersChoice(f: ScaleFacts, cm: number, key: string): ScaleTask {
  const correct = mapCmToMeters(cm, f);
  // distractors encode concrete misconceptions
  const raw: Array<{ value: number; mis?: string }> = [
    { value: correct },
    { value: round((cm * f.denominator) / 1000), mis: "mis.decimal_shift" }, // e.g. 4 × 25 = 100
    { value: round((cm * f.denominator) / 10), mis: "mis.cm_to_m_factor" }, // e.g. 10 000
    { value: correct === f.metersPerCm ? round(f.metersPerCm * 2) : f.metersPerCm, mis: "mis.one_segment" },
  ];
  const unique = raw.filter((o, i) => raw.findIndex((p) => p.value === o.value) === i);
  while (unique.length < 4) unique.push({ value: round(correct + f.metersPerCm * unique.length), mis: "mis.count_segments" });
  const ids = ["A", "B", "C", "D"];
  // stable but not always first: order by value
  const sorted = [...unique].sort((a, b) => a.value - b.value);
  const options = sorted.map((o, i) => ({ id: ids[i], value: o.value, unit: "m" as Unit }));
  const misconceptions: Record<string, string> = {};
  sorted.forEach((o, i) => {
    if (o.mis) misconceptions[ids[i]] = o.mis;
  });
  const answerId = ids[sorted.findIndex((o) => o.value === correct)];
  return {
    kind: "choice",
    key,
    promptKey: "task.cmToMeters",
    params: { cm },
    options,
    answer: { optionId: answerId },
    misconceptions,
    steps: cmSteps(f, cm),
    hintKey: "hint.cmToMeters",
  };
}

function cmToMetersNumber(f: ScaleFacts, cm: number, key: string): ScaleTask {
  return {
    kind: "number",
    key,
    promptKey: "task.cmToMetersGap",
    params: { cm },
    unit: "m",
    answer: { value: mapCmToMeters(cm, f) },
    steps: cmSteps(f, cm),
    hintKey: "hint.cmToMeters",
  };
}

function cmToKmNumber(f: ScaleFacts, cm: number, key: string): ScaleTask {
  const m = mapCmToMeters(cm, f);
  return {
    kind: "number",
    key,
    promptKey: "task.cmToKmGap",
    params: { cm },
    unit: "km",
    answer: { value: round(m / 1000) },
    steps: [...cmSteps(f, cm), { key: "step.mToKm", params: { m, km: round(m / 1000) } }],
    hintKey: "hint.cmToKm",
  };
}

function metersToCmNumber(f: ScaleFacts, value: number, unit: Unit, key: string): ScaleTask {
  const meters = toMeters(value, unit);
  const cm = natureToMapCm(value, unit, f);
  const steps: Step[] = [{ key: "step.scaleToMeters", params: { denominator: f.denominator, m: f.metersPerCm } }];
  if (unit === "km") steps.push({ key: "step.kmToM", params: { km: value, m: meters } });
  steps.push({ key: "step.divide", params: { m: meters, per: f.metersPerCm, cm } });
  return {
    kind: "number",
    key,
    promptKey: unit === "km" ? "task.kmToCmGap" : "task.metersToCmGap",
    params: { value },
    unit: "cm",
    answer: { value: cm },
    steps,
    hintKey: "hint.metersToCm",
  };
}

function matchTask(f: ScaleFacts, cms: number[], key: string): ScaleTask {
  const left = cms.map((cm, i) => ({ id: `L${i + 1}`, value: cm, unit: "cm" as Unit }));
  const values = cms.map((cm) => mapCmToMeters(cm, f));
  // right side shown in a different order than the left side
  const order = [2, 0, 1].slice(0, cms.length);
  const right = order.map((j, i) => ({ id: `R${i + 1}`, value: values[j], unit: "m" as Unit }));
  const pairs: Record<string, string> = {};
  left.forEach((l, i) => {
    const r = right.find((x) => x.value === values[i]);
    if (r) pairs[l.id] = r.id;
  });
  return {
    kind: "match",
    key,
    promptKey: "task.match",
    params: {},
    left,
    right,
    answer: { pairs },
    steps: [{ key: "step.scaleToMeters", params: { denominator: f.denominator, m: f.metersPerCm } }, ...cms.map((cm) => ({ key: "step.multiply", params: { cm, per: f.metersPerCm, m: mapCmToMeters(cm, f) } }))],
    hintKey: "hint.cmToMeters",
  };
}

function cmSteps(f: ScaleFacts, cm: number): Step[] {
  return [
    { key: "step.scaleToMeters", params: { denominator: f.denominator, m: f.metersPerCm } },
    { key: "step.multiply", params: { cm, per: f.metersPerCm, m: mapCmToMeters(cm, f) } },
  ];
}

/** Recompute every task from the facts; used as a guard before tasks are stored. */
export function verifyTask(t: ScaleTask, f: ScaleFacts): boolean {
  if (t.kind === "choice") {
    const opt = t.options.find((o) => o.id === t.answer.optionId);
    return !!opt && opt.value === mapCmToMeters(Number(t.params.cm), f) && t.options.length === 4;
  }
  if (t.kind === "number") {
    if (t.promptKey === "task.cmToMetersGap") return t.answer.value === mapCmToMeters(Number(t.params.cm), f);
    if (t.promptKey === "task.cmToKmGap") return t.answer.value === round(mapCmToMeters(Number(t.params.cm), f) / 1000);
    if (t.promptKey === "task.metersToCmGap") return t.answer.value === natureToMapCm(Number(t.params.value), "m", f);
    if (t.promptKey === "task.kmToCmGap") return t.answer.value === natureToMapCm(Number(t.params.value), "km", f);
    return false;
  }
  return t.left.every((l) => {
    const r = t.right.find((x) => x.id === t.answer.pairs[l.id]);
    return !!r && r.value === mapCmToMeters(l.value, f);
  });
}

/** Parse a question like "Wie weit sind 4 cm?" or "How many cm are 500 m?" */
export function parseDistanceQuestion(q: string): Quantity | null {
  const m = new RegExp(NUM.replace("\\d+)", "\\d+(?:[.,]\\d+)?)") + String.raw`\s*(cm|zentimeter|centim[eè]tres?|centimeters?|km|kilometern?|kilom[eè]tres?|kilometers?|m|metern?|m[eè]tres?|meters?)\b`, "i").exec(q);
  if (!m) return null;
  const raw = m[1];
  const value = /[.,]\d{1,2}$/.test(raw) ? Number(raw.replace(",", ".")) : parseNumber(raw);
  const u = m[2].toLowerCase();
  const unit: Unit = u.startsWith("c") || u.startsWith("z") ? "cm" : u.startsWith("k") ? "km" : "m";
  return Number.isFinite(value) && value > 0 ? { value, unit } : null;
}
