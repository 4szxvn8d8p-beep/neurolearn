import { BASE_FORMATS, type Format } from "./decision";

export type SummaryTrial = {
  format: Format;
  phase: "learn" | "recall";
  correct: boolean;
  elapsedMs: number;
  /** 1–5, optional */
  confidence: number | null;
};

export type FormatSummary = {
  format: Format;
  direct: { correct: number; total: number };
  recall: { correct: number; total: number };
  /** median answer time of the direct questions in seconds (rounded to 0.1), null without answers */
  medianSeconds: number | null;
};

export type Calibration = {
  /** answers with a confidence value */
  rated: number;
  /** confidence 4–5 */
  sureRight: number;
  sureWrong: number;
  /** confidence 1–2 */
  unsureRight: number;
  unsureWrong: number;
};

export type TestSummary = {
  formats: FormatSummary[];
  calibration: Calibration;
  /**
   * How clear the difference between the formats is:
   * "clear" = the best format leads by at least 2 direct hits,
   * "narrow" = it leads by 1, "none" = tie at the top.
   */
  spread: "clear" | "narrow" | "none";
};

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  const m = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  return Math.round(m / 100) / 10;
}

/**
 * Result page of the profile test. Pure description of what was measured;
 * the start format itself comes from suggestStartFormat.
 */
export function summarizeTest(trials: SummaryTrial[], compared: readonly Format[] = BASE_FORMATS): TestSummary {
  const formats = compared.map((format) => {
    const learn = trials.filter((t) => t.format === format && t.phase === "learn");
    const recall = trials.filter((t) => t.format === format && t.phase === "recall");
    return {
      format,
      direct: { correct: learn.filter((t) => t.correct).length, total: learn.length },
      recall: { correct: recall.filter((t) => t.correct).length, total: recall.length },
      medianSeconds: median(learn.map((t) => t.elapsedMs)),
    };
  });
  const rated = trials.filter((t) => t.confidence !== null);
  const calibration: Calibration = {
    rated: rated.length,
    sureRight: rated.filter((t) => t.confidence! >= 4 && t.correct).length,
    sureWrong: rated.filter((t) => t.confidence! >= 4 && !t.correct).length,
    unsureRight: rated.filter((t) => t.confidence! <= 2 && t.correct).length,
    unsureWrong: rated.filter((t) => t.confidence! <= 2 && !t.correct).length,
  };
  const hits = formats.map((f) => f.direct.correct).sort((a, b) => b - a);
  const gap = hits[0] - hits[1];
  return { formats, calibration, spread: gap >= 2 ? "clear" : gap === 1 ? "narrow" : "none" };
}
