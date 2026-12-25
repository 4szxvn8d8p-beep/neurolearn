import { BASE_FORMATS, type Format } from "./decision";

export type TrialResult = { format: Format; phase: "learn" | "recall"; correct: boolean };

export type FormatTally = { format: Format; correct: number; total: number };

export type StartSuggestion = {
  /** null = start stays open (incomplete test or unresolved tie) */
  format: Format | null;
  basis: "most_hits" | "tie_preference" | "open_tie" | "incomplete";
  tallies: FormatTally[];
  recall: FormatTally[];
};

/**
 * Spec page 5 (draft rule): the most direct hits decide the start format.
 * On a tie, the stated preference among the tied formats decides, otherwise free choice.
 * Without a complete test the start stays open. Recall trials are reported separately.
 */
export function suggestStartFormat(
  trials: TrialResult[],
  preference: Format | null,
  questionsPerFormat = 2,
  /** the formats this run compared */
  formats: readonly Format[] = BASE_FORMATS,
): StartSuggestion {
  const tally = (phase: "learn" | "recall") =>
    formats.map((format) => {
      const rows = trials.filter((t) => t.format === format && t.phase === phase);
      return { format, correct: rows.filter((r) => r.correct).length, total: rows.length };
    });
  const tallies = tally("learn");
  const recall = tally("recall");
  const complete = tallies.every((t) => t.total >= questionsPerFormat);
  if (!complete) return { format: null, basis: "incomplete", tallies, recall };
  const best = Math.max(...tallies.map((t) => t.correct));
  const top = tallies.filter((t) => t.correct === best).map((t) => t.format);
  if (top.length === 1) return { format: top[0], basis: "most_hits", tallies, recall };
  if (preference && top.includes(preference)) return { format: preference, basis: "tie_preference", tallies, recall };
  return { format: null, basis: "open_tie", tallies, recall };
}
