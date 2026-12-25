import { describe, expect, it } from "vitest";
import { explainResult, summarizeTest, type SummaryTrial } from "@/domain/learning";

type F = "text" | "diagram" | "practice";
/** Builds trials: direct hits out of 4 and recall hits out of 2 per format; confidence optional. */
function trials(direct: Record<F, number>, recall: Record<F, number>, confidence: (f: F, k: number, correct: boolean) => number | null = () => null): SummaryTrial[] {
  return (["text", "diagram", "practice"] as F[]).flatMap((f) => [
    ...[0, 1, 2, 3].map((k) => ({ format: f, phase: "learn" as const, correct: k < direct[f], elapsedMs: 4000, confidence: confidence(f, k, k < direct[f]) })),
    ...[0, 1].map((k) => ({ format: f, phase: "recall" as const, correct: k < recall[f], elapsedMs: 4000, confidence: null })),
  ]);
}
const keys = (s: ReturnType<typeof explainResult>) => s.map((x) => x.key);

describe("Neo explains the test result", () => {
  it("walks from the measurement to the decision, the reason, the caveat and the outlook", () => {
    const summary = summarizeTest(trials({ text: 1, diagram: 4, practice: 2 }, { text: 0, diagram: 2, practice: 1 }));
    const s = explainResult({ summary, basis: "most_hits", startFormat: "diagram", preference: null });
    expect(keys(s)).toEqual(["intro", "measured", "decisionMostHits", "why.diagram", "recallSame", "noTypeClear", "outlook"]);
    expect(s[1].params).toEqual({ scores: [{ format: "text", correct: 1 }, { format: "diagram", correct: 4 }, { format: "practice", correct: 2 }], n: 4 });
    expect(s[2].params).toEqual({ format: "diagram", a: 4, n: 4 });
  });

  it("explains a tie decided by the own preference and a different recall winner", () => {
    const summary = summarizeTest(trials({ text: 3, diagram: 3, practice: 1 }, { text: 1, diagram: 0, practice: 2 }));
    const s = explainResult({ summary, basis: "tie_preference", startFormat: "text", preference: "text" });
    expect(s.find((x) => x.key === "decisionTiePreference")?.params).toEqual({ formats: ["text", "diagram"], format: "text" });
    expect(s.find((x) => x.key === "recallDifferent")?.params).toEqual({ formats: ["practice"] });
    // the preference already decided: no extra preference step
    expect(keys(s).some((k) => k.startsWith("preference"))).toBe(false);
    expect(keys(s)).toContain("noTypeNarrow");
  });

  it("names a mismatch between preference and measurement, and confident errors", () => {
    const summary = summarizeTest(trials({ text: 4, diagram: 1, practice: 1 }, { text: 2, diagram: 2, practice: 2 }, (_f, _k, correct) => (correct ? 3 : 5)));
    const s = explainResult({ summary, basis: "most_hits", startFormat: "text", preference: "practice" });
    expect(s.find((x) => x.key === "preferenceDifferent")?.params).toEqual({ preferred: "practice", format: "text" });
    expect(keys(s)).toContain("recallEqual");
    expect(s.find((x) => x.key === "confidenceSureWrong")?.params).toEqual({ n: 6 });
  });

  it("without a start format there is no reason step; the caveat and outlook always come last", () => {
    const summary = summarizeTest(trials({ text: 2, diagram: 2, practice: 2 }, { text: 1, diagram: 1, practice: 1 }));
    for (const basis of ["open_tie", "accessibility"] as const) {
      const s = explainResult({ summary, basis, startFormat: null, preference: null });
      expect(keys(s).some((k) => k.startsWith("why."))).toBe(false);
      expect(keys(s).slice(-2)).toEqual(["noTypeNarrow", "outlook"]);
    }
  });
});

describe("Neo explains incomplete data", () => {
  it("falls back to the open case when a format-based decision has no format", () => {
    const summary = summarizeTest(trials({ text: 1, diagram: 2, practice: 0 }, { text: 0, diagram: 0, practice: 0 }));
    const s = explainResult({ summary, basis: "most_hits", startFormat: null, preference: null });
    expect(s.map((x) => x.key)).toContain("decisionOpen");
  });
});
