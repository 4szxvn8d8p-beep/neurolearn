/**
 * Typed port of reference/decision.mts (unchanged reference kept in the repo root).
 * Pure functions: no database, browser or language model.
 * Parity with the reference is asserted in tests/unit/domain/decision.test.ts.
 */

export const RULE_VERSION = "ref-2.0";

/**
 * "audio" and "video" were added on 2026-12-25 (owner decision). The reference knows
 * the three base formats; every rule below treats all formats alike, so parity holds.
 */
export const FORMATS = ["text", "diagram", "audio", "video", "practice"] as const;
export type Format = (typeof FORMATS)[number];

/** Formats that need no sound: the short profile test and runs from before audio and video. */
export const BASE_FORMATS = ["text", "diagram", "practice"] as const satisfies readonly Format[];

export const ACTIONS = ["retry_unaided", "contrast", "simplify", "switch_format", "transfer"] as const;
export type Action = (typeof ACTIONS)[number];

export type Stage = 0 | 1 | 2;
export const REVIEW_DAYS = [1, 3, 7] as const;

export type Round = {
  kind: "now" | "review";
  correct: number;
  total: number;
  stage: Stage;
  /** wrong on first attempt AND confidence >= 4/5 */
  confidentError: boolean;
  /** help before submitting, includes premature solution / evidence reveal */
  assisted: boolean;
};

export type Decision = { action: Action; stage: Stage; afterDays: number };

/** Reason codes explain which rule fired. They map to i18n keys in the UI. */
export type ReasonCode = "assisted" | "confident_error" | "below_half" | "below_80" | "at_least_80";

export function isFormat(v: unknown): v is Format {
  return typeof v === "string" && (FORMATS as readonly string[]).includes(v);
}

export function decide(r: Round): Decision {
  if (
    !Number.isInteger(r.total) ||
    r.total < 1 ||
    !Number.isInteger(r.correct) ||
    r.correct < 0 ||
    r.correct > r.total ||
    ![0, 1, 2].includes(r.stage) ||
    !["now", "review"].includes(r.kind) ||
    typeof r.confidentError !== "boolean" ||
    typeof r.assisted !== "boolean" ||
    (r.confidentError && r.correct === r.total)
  ) {
    throw new RangeError("bad_round");
  }
  const score = r.correct / r.total;
  const action: Action = r.assisted
    ? "retry_unaided"
    : r.confidentError
      ? "contrast"
      : score < 0.5
        ? "simplify"
        : score < 0.8
          ? "switch_format"
          : "transfer";
  const advance = r.kind === "review" && action === "transfer";
  const stage = (advance ? Math.min(2, r.stage + 1) : 0) as Stage;
  return { action, stage, afterDays: REVIEW_DAYS[stage] };
}

/** Which rule of the priority table fired (top to bottom, first match wins). */
export function reasonFor(r: Round): ReasonCode {
  const score = r.correct / r.total;
  if (r.assisted) return "assisted";
  if (r.confidentError) return "confident_error";
  if (score < 0.5) return "below_half";
  if (score < 0.8) return "below_80";
  return "at_least_80";
}

export type Observation = {
  topic: string;
  level: string;
  format: Format;
  /** the unique origin session the review belongs to */
  session: string;
  /** share of correct answers in the review, 0..1 */
  retained: number;
  /** one independent unassisted review per session, 24–48 h */
  eligible: boolean;
};

export type FormatMean = { format: Format; mean: number; n: number };

/** Same algorithm as the reference, plus the per-format summary for display. */
export function rankFormats(rows: Observation[], topic: string, level: string): FormatMean[] {
  const seen = new Set<string>();
  const groups = new Map<Format, number[]>();
  for (const r of rows) {
    if (!r.eligible || r.topic !== topic || r.level !== level) continue;
    if (
      !Number.isFinite(r.retained) ||
      r.retained < 0 ||
      r.retained > 1 ||
      seen.has(r.session) ||
      !r.session ||
      !isFormat(r.format)
    ) {
      throw new RangeError("bad_observation");
    }
    seen.add(r.session);
    const scores = groups.get(r.format) ?? [];
    scores.push(r.retained);
    groups.set(r.format, scores);
  }
  return [...groups]
    .map(([format, v]) => ({ format, n: v.length, mean: v.reduce((a, b) => a + b, 0) / v.length }))
    .sort((a, b) => b.mean - a.mean);
}

export const MIN_SESSIONS_PER_FORMAT = 3;
export const MIN_GAP = 0.15;

export function preferred(rows: Observation[], topic: string, level: string): Format | null {
  const ranked = rankFormats(rows, topic, level).filter((f) => f.n >= MIN_SESSIONS_PER_FORMAT);
  if (ranked.length < 2 || ranked[0].mean - ranked[1].mean < MIN_GAP - 1e-10) return null;
  return ranked[0].format;
}

/** For switch_format: propose another available format, preferring measured data. */
export function alternativeFormat(current: Format, measuredBest: Format | null): Format {
  if (measuredBest && measuredBest !== current) return measuredBest;
  const order: Format[] = ["diagram", "practice", "text"];
  return order.find((f) => f !== current) ?? "text";
}
