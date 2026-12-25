export type Unit = "cm" | "m" | "km" | "in" | "ft" | "mi";
export type UsGround = "ft" | "mi";

const INCHES_PER_FOOT = 12;
const FEET_PER_MILE = 5280;
const INCHES_PER_MILE = INCHES_PER_FOOT * FEET_PER_MILE;

export type ScaleFacts = {
  denominator: number;
  metersPerCm: number;
  us?: { per: number; ground: UsGround };
};

export function mapUnitOf(f: ScaleFacts): { unit: "cm" | "in"; per: number; ground: Unit } {
  return f.us ? { unit: "in", per: f.us.per, ground: f.us.ground } : { unit: "cm", per: f.metersPerCm, ground: "m" };
}

const NUM = String.raw`(\d{1,3}(?:[ \u00a0\u202f'’.,]\d{3})+|\d+)`;

export function parseNumber(raw: string): number {
  return Number(raw.replace(/[ \u00a0\u202f'’.,]/g, ""));
}

const US_NUM = String.raw`(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|one)`;

function parseUsNumber(raw: string): number {
  return raw.toLowerCase() === "one" ? 1 : Number(raw.replace(/,/g, ""));
}

function statedPerInch(text: string): number | null {
  const m = new RegExp(String.raw`\b(?:one|1)\s*(?:inch|in\b\.?)[^.\n]{0,60}?(?<![\d.,])` + US_NUM + String.raw`\s*(feet|foot|ft\b|miles?|mi\b)`, "i").exec(text);
  if (!m) return null;
  return parseUsNumber(m[1]) * (/^f/i.test(m[2]) ? INCHES_PER_FOOT : INCHES_PER_MILE);
}

function usPerInch(denominator: number): ScaleFacts["us"] | undefined {
  if (denominator >= INCHES_PER_MILE && Number.isInteger((denominator / INCHES_PER_MILE) * 2)) return { per: denominator / INCHES_PER_MILE, ground: "mi" };
  if (denominator % INCHES_PER_FOOT === 0) return { per: denominator / INCHES_PER_FOOT, ground: "ft" };
  return undefined;
}

function usesUsUnits(text: string): boolean {
  if (/\b(?:inch(?:es)?|feet|miles?)\b/i.test(text)) return true;
  return /\bscale\b/i.test(text) && !/centim|zentim|kilom|\bmet(?:er|re)s?\b|\b(?:cm|km|m)\b/i.test(text);
}

export function parseScaleFacts(text: string): { facts: ScaleFacts | null; warning?: "inconsistent" } {
  const ratio = new RegExp(String.raw`(?:massstab|maßstab|scale|échelle|echelle)(?:\s+(?:of|is))?\s*:?\s*1\s*:\s*` + NUM, "i").exec(text);
  const perInch = statedPerInch(text);
  if (!ratio && !(perInch && /\b(?:map|scale)\b/i.test(text))) return { facts: null };
  const denominator = ratio ? parseNumber(ratio[1]) : perInch!;
  if (!Number.isInteger(denominator) || denominator < 100 || denominator > 10_000_000) return { facts: null };
  const metersPerCm = denominator / 100;
  if (perInch && Math.abs(perInch - denominator) / denominator > 0.03) return { facts: null, warning: "inconsistent" };
  const stated = new RegExp(String.raw`(?:ein|1)\s*(?:zentimeter|cm|centimet(?:er|re|ro)s?)[^.\n]{0,60}?` + NUM + String.raw`\s*(?:metern|meter|m\b|metres|meters|mètres)`, "i").exec(text);
  if (stated) {
    const v = parseNumber(stated[1]);
    if (v !== metersPerCm && v !== denominator) return { facts: null, warning: "inconsistent" };
  }
  const us = usesUsUnits(text) ? usPerInch(denominator) : undefined;
  return { facts: us ? { denominator, metersPerCm, us } : { denominator, metersPerCm } };
}

export function toMeters(value: number, unit: Unit): number {
  return unit === "km" ? value * 1000 : unit === "cm" ? value / 100 : value;
}

export function mapCmToMeters(cm: number, f: ScaleFacts): number {
  return round(cm * f.metersPerCm);
}

export function natureToMapCm(value: number, unit: Unit, f: ScaleFacts): number {
  return round(toMeters(value, unit) / f.metersPerCm);
}

export function mapInToGround(inches: number, ground: UsGround, f: ScaleFacts): number {
  return round((inches * f.denominator) / (ground === "ft" ? INCHES_PER_FOOT : INCHES_PER_MILE));
}

export function groundToMapIn(value: number, ground: UsGround, f: ScaleFacts): number {
  return round((value * (ground === "ft" ? INCHES_PER_FOOT : INCHES_PER_MILE)) / f.denominator);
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

const BASE_SETS = [
  { a: 4, back: 500, b: 3, m: [1, 2, 6], c: 7 },
  { a: 5, back: 750, b: 2, m: [1, 3, 8], c: 6 },
  { a: 6, back: 1000, b: 3, m: [2, 4, 5], c: 9 },
  { a: 8, back: 250, b: 5, m: [1, 4, 7], c: 3 },
];

export function scaleSet(f: ScaleFacts, variant: Variant, seed: number): ScaleTask[] {
  const s = BASE_SETS[Math.abs(seed) % BASE_SETS.length];
  if (f.us) return usScaleSet(f, f.us, variant, s);
  const k = f.metersPerCm;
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
  const raw: Array<{ value: number; mis?: string }> = [
    { value: correct },
    { value: round((cm * f.denominator) / 1000), mis: "mis.decimal_shift" },
    { value: round((cm * f.denominator) / 10), mis: "mis.cm_to_m_factor" },
    { value: correct === f.metersPerCm ? round(f.metersPerCm * 2) : f.metersPerCm, mis: "mis.one_segment" },
  ];
  const unique = raw.filter((o, i) => raw.findIndex((p) => p.value === o.value) === i);
  while (unique.length < 4) unique.push({ value: round(correct + f.metersPerCm * unique.length), mis: "mis.count_segments" });
  const ids = ["A", "B", "C", "D"];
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

function usScaleSet(f: ScaleFacts, us: NonNullable<ScaleFacts["us"]>, variant: Variant, s: (typeof BASE_SETS)[number]): ScaleTask[] {
  switch (variant) {
    case "simplify":
      return [inToGroundNumber(f, us, 1, "simplify-1"), inToGroundChoice(f, us, 2, "simplify-2"), inToGroundNumber(f, us, 3, "simplify-3")];
    case "transfer":
      return [
        groundToInNumber(f, us, s.b + 3, "transfer-1"),
        inToGroundNumber(f, us, s.a + 0.5, "transfer-2"),
        groundToInNumber(f, us, s.c + 1.5, "transfer-3"),
        usMatchTask(f, us, s.m.map((x) => x + 1), "transfer-4"),
        inToGroundChoice(f, us, s.c + 2, "transfer-5"),
      ];
    default:
      return [
        inToGroundChoice(f, us, s.a, `${variant}-1`),
        groundToInNumber(f, us, s.back / 250, `${variant}-2`),
        inToGroundChoice(f, us, s.b, `${variant}-3`),
        usMatchTask(f, us, s.m, `${variant}-4`),
        inToGroundNumber(f, us, s.c, `${variant}-5`),
      ];
  }
}

type Us = NonNullable<ScaleFacts["us"]>;

function usScaleStep(f: ScaleFacts, us: Us): Step {
  return { key: us.ground === "ft" ? "step.scaleToFeet" : "step.scaleToMiles", params: { denominator: f.denominator, v: us.per } };
}

function inSteps(f: ScaleFacts, us: Us, inches: number): Step[] {
  return [usScaleStep(f, us), { key: "step.multiplyUs", params: { in: inches, per: us.per, v: mapInToGround(inches, us.ground, f), u: us.ground } }];
}

function inToGroundChoice(f: ScaleFacts, us: Us, inches: number, key: string): ScaleTask {
  const correct = mapInToGround(inches, us.ground, f);
  const raw: Array<{ value: number; mis: string }> =
    us.ground === "ft"
      ? [
          { value: inches * f.denominator, mis: "mis.inches_not_feet" },
          { value: round((inches * f.denominator) / 10), mis: "mis.in_to_ft_factor" },
          { value: us.per, mis: "mis.one_segment" },
        ]
      : [
          { value: round(inches + us.per), mis: "mis.added" },
          { value: us.per, mis: "mis.one_segment" },
        ];
  const all: Array<{ value: number; mis?: string }> = [{ value: correct }];
  const add = (value: number, mis: string) => {
    if (!all.some((o) => o.value === value)) all.push({ value, mis });
  };
  raw.forEach((o) => add(o.value, o.mis));
  for (let n = 1; all.length < 4; n++) add(round(correct + us.per * n), "mis.count_segments");
  const ids = ["A", "B", "C", "D"];
  const sorted = [...all].sort((a, b) => a.value - b.value);
  const misconceptions: Record<string, string> = {};
  sorted.forEach((o, i) => {
    if (o.mis) misconceptions[ids[i]] = o.mis;
  });
  return {
    kind: "choice",
    key,
    promptKey: us.ground === "ft" ? "task.inToFeet" : "task.inToMiles",
    params: { in: inches },
    options: sorted.map((o, i) => ({ id: ids[i], value: o.value, unit: us.ground })),
    answer: { optionId: ids[sorted.findIndex((o) => o.value === correct)] },
    misconceptions,
    steps: inSteps(f, us, inches),
    hintKey: "hint.inToGround",
  };
}

function inToGroundNumber(f: ScaleFacts, us: Us, inches: number, key: string): ScaleTask {
  return {
    kind: "number",
    key,
    promptKey: us.ground === "ft" ? "task.inToFeetGap" : "task.inToMilesGap",
    params: { in: inches },
    unit: us.ground,
    answer: { value: mapInToGround(inches, us.ground, f) },
    steps: inSteps(f, us, inches),
    hintKey: "hint.inToGround",
  };
}

function groundToInNumber(f: ScaleFacts, us: Us, inches: number, key: string): ScaleTask {
  const value = mapInToGround(inches, us.ground, f);
  const result = groundToMapIn(value, us.ground, f);
  return {
    kind: "number",
    key,
    promptKey: us.ground === "ft" ? "task.feetToInGap" : "task.milesToInGap",
    params: { value },
    unit: "in",
    answer: { value: result },
    steps: [usScaleStep(f, us), { key: "step.divideUs", params: { v: value, per: us.per, in: result, u: us.ground } }],
    hintKey: "hint.groundToIn",
  };
}

function usMatchTask(f: ScaleFacts, us: Us, inches: number[], key: string): ScaleTask {
  const left = inches.map((n, i) => ({ id: `L${i + 1}`, value: n, unit: "in" as Unit }));
  const order = [2, 0, 1].slice(0, inches.length);
  const right = order.map((j, i) => ({ id: `R${i + 1}`, value: mapInToGround(inches[j], us.ground, f), unit: us.ground as Unit }));
  return {
    kind: "match",
    key,
    promptKey: "task.match",
    params: {},
    left,
    right,
    answer: { pairs: Object.fromEntries(left.map((l, i) => [l.id, right[order.indexOf(i)].id])) },
    steps: [usScaleStep(f, us), ...inches.map((n) => inSteps(f, us, n)[1])],
    hintKey: "hint.inToGround",
  };
}

export function verifyTask(t: ScaleTask, f: ScaleFacts): boolean {
  if (f.us) return verifyUsTask(t, f, f.us.ground);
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

function verifyUsTask(t: ScaleTask, f: ScaleFacts, ground: UsGround): boolean {
  const real = (inches: number) => mapInToGround(inches, ground, f);
  if (t.kind === "choice") {
    const values = new Set(t.options.map((o) => o.value));
    const opt = t.options.find((o) => o.id === t.answer.optionId);
    return !!opt && opt.unit === ground && opt.value === real(Number(t.params.in)) && values.size === 4;
  }
  if (t.kind === "number") {
    if (t.promptKey === "task.inToFeetGap" || t.promptKey === "task.inToMilesGap") return t.unit === ground && t.answer.value === real(Number(t.params.in));
    if (t.promptKey === "task.feetToInGap" || t.promptKey === "task.milesToInGap") return t.unit === "in" && t.answer.value === groundToMapIn(Number(t.params.value), ground, f);
    return false;
  }
  return t.left.every((l) => {
    const r = t.right.find((x) => x.id === t.answer.pairs[l.id]);
    return !!r && r.value === real(l.value);
  });
}

export function parseAnswerNumber(raw: string, locale: "de" | "en" | "fr"): number | null {
  const s = raw.trim().replace(/['’\s]/g, "");
  if (!s) return null;
  const grouped = locale === "en" && /^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(s);
  const n = Number(grouped ? s.replace(/,/g, "") : s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

const US_QUANTITY = new RegExp(String.raw`(?<![\d.,])` + US_NUM.replace("|one", "") + String.raw`\s*(inch(?:es)?\b|in\b(?=\.?\s*(?:$|[?!,=)]|on\b|equals?\b|is\b|are\b|represents?\b|mean\b))|zoll\b|pouces?\b|feet\b|foot\b|ft\b|fuss\b|pieds?\b|miles?\b|mi\b|meilen?\b|milles?\b|″|")`, "i");

export function parseDistanceQuestion(q: string): Quantity | null {
  const us = US_QUANTITY.exec(q);
  if (us) {
    const u = us[2].toLowerCase();
    const value = parseUsNumber(us[1]);
    return value > 0 ? { value, unit: /^(f|pied)/.test(u) ? "ft" : u.startsWith("m") ? "mi" : "in" } : null;
  }
  const m = new RegExp(NUM.replace("\\d+)", "\\d+(?:[.,]\\d+)?)") + String.raw`\s*(cm|zentimeter|centim[eè]tres?|centimeters?|km|kilometern?|kilom[eè]tres?|kilometers?|m|metern?|m[eè]tres?|meters?)\b`, "i").exec(q);
  if (!m) return null;
  const raw = m[1];
  const value = /[.,]\d{1,2}$/.test(raw) ? Number(raw.replace(",", ".")) : parseNumber(raw);
  const u = m[2].toLowerCase();
  const unit: Unit = u.startsWith("c") || u.startsWith("z") ? "cm" : u.startsWith("k") ? "km" : "m";
  return Number.isFinite(value) && value > 0 ? { value, unit } : null;
}
