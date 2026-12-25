import type { Format } from "./decision";
import type { StartSuggestion } from "./start-format";
import type { TestSummary } from "./test-summary";

export type NeoMood = "wave" | "think" | "happy" | "cheer";

export type FormatScore = { format: Format; correct: number };
export type ExplainParam = string | number | Format | Format[] | FormatScore[];

export type ExplainStep = {
  key: string;
  params: Record<string, ExplainParam>;
  mood: NeoMood;
};

type Basis = StartSuggestion["basis"] | "accessibility";

export function explainResult(input: {
  summary: TestSummary;
  basis: Basis;
  startFormat: Format | null;
  preference: Format | null;
}): ExplainStep[] {
  const { summary, startFormat: f, preference } = input;
  const basis: Basis = (input.basis === "most_hits" || input.basis === "tie_preference") && !f ? "open_tie" : input.basis;
  const steps: ExplainStep[] = [];
  const by = (format: Format) => summary.formats.find((x) => x.format === format)!;
  const n = Math.max(...summary.formats.map((x) => x.direct.total));

  steps.push({ key: "intro", params: {}, mood: "wave" });
  steps.push({
    key: "measured",
    params: { scores: summary.formats.map((x) => ({ format: x.format, correct: x.direct.correct })), n },
    mood: "think",
  });

  const best = Math.max(...summary.formats.map((x) => x.direct.correct));
  const tied = summary.formats.filter((x) => x.direct.correct === best).map((x) => x.format);
  switch (basis) {
    case "most_hits":
      steps.push({ key: "decisionMostHits", params: { format: f!, a: by(f!).direct.correct, n }, mood: "happy" });
      break;
    case "tie_preference":
      steps.push({ key: "decisionTiePreference", params: { formats: tied, format: f! }, mood: "happy" });
      break;
    case "accessibility":
      steps.push({ key: "decisionAccessibility", params: {}, mood: "think" });
      break;
    default:
      steps.push({ key: "decisionOpen", params: { formats: tied }, mood: "think" });
  }

  if (f) steps.push({ key: `why.${f}`, params: { format: f }, mood: "think" });

  const recallBest = Math.max(...summary.formats.map((x) => x.recall.correct));
  const recallTop = summary.formats.filter((x) => x.recall.correct === recallBest).map((x) => x.format);
  const recallTotal = Math.max(...summary.formats.map((x) => x.recall.total));
  if (recallTotal > 0) {
    if (recallTop.length === summary.formats.length) steps.push({ key: "recallEqual", params: { a: recallBest, n: recallTotal }, mood: "think" });
    else if (f && recallTop.length === 1 && recallTop[0] === f) steps.push({ key: "recallSame", params: { format: f }, mood: "happy" });
    else steps.push({ key: "recallDifferent", params: { formats: recallTop }, mood: "think" });
  }

  if (preference && f && basis !== "tie_preference") {
    steps.push(preference === f ? { key: "preferenceSame", params: { format: f }, mood: "happy" } : { key: "preferenceDifferent", params: { preferred: preference, format: f }, mood: "think" });
  }

  const c = summary.calibration;
  if (c.sureWrong > 0) steps.push({ key: "confidenceSureWrong", params: { n: c.sureWrong }, mood: "think" });
  else if (c.sureRight >= 3) steps.push({ key: "confidenceGood", params: { n: c.sureRight }, mood: "happy" });

  steps.push({ key: summary.spread === "clear" ? "noTypeClear" : "noTypeNarrow", params: { n }, mood: "think" });
  steps.push({ key: "outlook", params: {}, mood: "cheer" });
  return steps;
}
