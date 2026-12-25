import { describe, expect, it } from "vitest";
import {
  assignmentForRun,
  correctAnswer,
  dueAt,
  isCurrentAssignment,
  LEARN_ITEMS,
  NETWORKS,
  optionsFor,
  questionsFor,
  RECALL_ITEMS,
  parseDistanceQuestion,
  parseScaleFacts,
  reviewEligibility,
  scaleSet,
  suggestStartFormat,
  summarizeTest,
  verifyTask,
} from "@/domain/learning";

const H = 3600 * 1000;

describe("schedule", () => {
  it("plans 1, 3 and 7 days in 24-hour steps (UTC)", () => {
    const t = new Date("2026-12-22T15:00:00Z");
    expect(dueAt(t, 0).toISOString()).toBe("2026-12-23T15:00:00.000Z");
    expect(dueAt(t, 1).toISOString()).toBe("2026-12-25T15:00:00.000Z");
    expect(dueAt(t, 2).toISOString()).toBe("2026-12-29T15:00:00.000Z");
  });
});

describe("review eligibility (T08)", () => {
  const base = {
    originFinishedAt: new Date(0),
    originFormat: "diagram",
    originSimulated: false,
    reviewStartedAt: new Date(25 * H),
    reviewFormat: "diagram",
    reviewAssisted: false,
    reviewSimulated: false,
    isFirstReviewOfOrigin: true,
  };
  it("a real free first review after 25 h qualifies", () => expect(reviewEligibility(base)).toBe("ok"));
  it("simulated time never qualifies", () => expect(reviewEligibility({ ...base, reviewSimulated: true })).toBe("simulated_time"));
  it("help, mixed format, timing and repeats are excluded", () => {
    expect(reviewEligibility({ ...base, reviewAssisted: true })).toBe("assisted");
    expect(reviewEligibility({ ...base, reviewFormat: "text" })).toBe("mixed_format");
    expect(reviewEligibility({ ...base, reviewStartedAt: new Date(23 * H) })).toBe("too_early");
    expect(reviewEligibility({ ...base, reviewStartedAt: new Date(49 * H) })).toBe("too_late");
    expect(reviewEligibility({ ...base, isFirstReviewOfOrigin: false })).toBe("not_first_review");
    expect(reviewEligibility({ ...base, isProfileTrial: true })).toBe("profile_trial");
  });
});

describe("profile networks", () => {
  it("rotates order and network assignment across runs", () => {
    const a = assignmentForRun(0);
    const b = assignmentForRun(1);
    expect(a.order).not.toEqual(b.order);
    expect(new Set(Object.values(a.networkFor)).size).toBe(3);
    const pairs = new Set([0, 1, 2, 3, 4, 5].map((i) => JSON.stringify(assignmentForRun(i).networkFor)));
    expect(pairs.size).toBeGreaterThan(1);
  });
  it("with sound all five formats get their own world and every format takes every position", () => {
    const runs = [0, 1, 2, 3, 4].map((i) => assignmentForRun(i, "sound"));
    for (const r of runs) {
      expect(new Set(r.order)).toEqual(new Set(["text", "diagram", "audio", "video", "practice"]));
      expect(new Set(Object.values(r.networkFor)).size).toBe(5);
      expect(isCurrentAssignment(r.networkFor)).toBe(true);
    }
    for (let pos = 0; pos < 5; pos++) expect(new Set(runs.map((r) => r.order[pos])).size).toBe(5);
    // without sound the test is the same as before audio and video
    expect(assignmentForRun(1).order).toEqual(["diagram", "practice", "text"]);
  });
  it("always offers four options including the answer, stable per seed", () => {
    for (const n of Object.values(NETWORKS))
      for (const item of [...LEARN_ITEMS, ...RECALL_ITEMS]) {
        const o = optionsFor(n, item, "run-1");
        expect(o).toHaveLength(4);
        expect(new Set(o).size).toBe(4);
        expect(o).toContain(correctAnswer(n, item));
        expect(optionsFor(n, item, "run-1")).toEqual(o);
      }
    expect(correctAnswer(NETWORKS.m1, "second")).toBe("lake");
    expect(correctAnswer(NETWORKS.m1, "after_second")).toBe("bridge");
    expect(correctAnswer(NETWORKS.m1, "branch_target")).toBe("farm");
    expect(correctAnswer(NETWORKS.m1, "end")).toBe("tower");
  });
  it("the odd-one-out question has exactly one stop that is not in the material", () => {
    for (const n of Object.values(NETWORKS)) {
      const inMaterial = new Set([...n.route, n.branch]);
      const o = optionsFor(n, "odd_one", "seed-x");
      expect(o.filter((x) => !inMaterial.has(x))).toEqual([correctAnswer(n, "odd_one")]);
    }
  });
  it("all worlds share one structure: 4 stops, 1 branch, 2 distractors, no duplicates", () => {
    for (const n of Object.values(NETWORKS)) {
      const all = [...n.route, n.branch, ...n.distractors];
      expect(all).toHaveLength(7);
      expect(new Set(all).size).toBe(7);
    }
    expect(new Set(Object.values(NETWORKS).map((n) => n.theme)).size).toBe(5);
  });
  it("asks 4 direct and 2 recall questions per world", () => {
    expect(questionsFor("m2", "learn", "s").map((q) => q.item)).toEqual(["second", "after_second", "branch_target", "odd_one"]);
    expect(questionsFor("m2", "recall", "s").map((q) => q.item)).toEqual(["start", "end"]);
  });
  it("recognises runs of the first test version", () => {
    expect(isCurrentAssignment(assignmentForRun(0).networkFor)).toBe(true);
    expect(isCurrentAssignment({ text: "n1", diagram: "n2", practice: "n3" })).toBe(false);
  });
});

describe("start format", () => {
  const trials = (hits: Record<string, number>) =>
    (["text", "diagram", "practice"] as const).flatMap((f) => [0, 1].map((i) => ({ format: f, phase: "learn" as const, correct: i < hits[f] })));
  it("most direct hits decide", () => expect(suggestStartFormat(trials({ text: 1, diagram: 2, practice: 0 }), null).format).toBe("diagram"));
  it("on a tie the own preference decides among the tied formats", () => {
    const t = trials({ text: 2, diagram: 2, practice: 1 });
    expect(suggestStartFormat(t, "text")).toMatchObject({ format: "text", basis: "tie_preference" });
    expect(suggestStartFormat(t, "practice")).toMatchObject({ format: null, basis: "open_tie" });
  });
  it("stays open without a complete test", () => expect(suggestStartFormat(trials({ text: 2, diagram: 2, practice: 2 }).slice(0, 3), null).basis).toBe("incomplete"));
  it("a run with audio and video is complete only when those were answered too", () => {
    const five = ["text", "diagram", "audio", "video", "practice"] as const;
    const t = trials({ text: 1, diagram: 1, practice: 1 });
    expect(suggestStartFormat(t, null, 2, five).basis).toBe("incomplete");
    const more = (["audio", "video"] as const).flatMap((f) => [0, 1].map((i) => ({ format: f, phase: "learn" as const, correct: f === "video" || i < 1 })));
    expect(suggestStartFormat([...t, ...more], null, 2, five)).toMatchObject({ format: "video", basis: "most_hits" });
  });
  it("recall trials are counted separately", () => {
    const s = suggestStartFormat([...trials({ text: 1, diagram: 2, practice: 0 }), { format: "text", phase: "recall", correct: true }], null);
    expect(s.recall.find((r) => r.format === "text")).toEqual({ format: "text", correct: 1, total: 1 });
    expect(s.tallies.find((r) => r.format === "text")?.total).toBe(2);
  });
});

describe("scale template", () => {
  const page1 = "Wanderkarte\nMassstab 1 : 25 000\n1 cm auf der Karte = 25 000 cm in der Natur\nEin Zentimeter auf der Karte entspricht 250 Metern in der Natur.";
  it("reads the scale from the source text", () => {
    expect(parseScaleFacts(page1).facts).toEqual({ denominator: 25000, metersPerCm: 250 });
    expect(parseScaleFacts("Massstab 1 : 50 000. Ein Zentimeter entspricht 500 Metern.").facts?.metersPerCm).toBe(500);
    expect(parseScaleFacts("Massstab 1 : 25 000. Ein Zentimeter entspricht 300 Metern.").warning).toBe("inconsistent");
    expect(parseScaleFacts("keine Angabe").facts).toBeNull();
  });
  it("generates up to five verified tasks per variant, 4 cm → 1000 m first", () => {
    const f = parseScaleFacts(page1).facts!;
    for (const v of ["base", "contrast", "simplify", "transfer", "retry_unaided", "switch_format"] as const)
      for (let seed = 0; seed < 6; seed++) {
        const tasks = scaleSet(f, v, seed);
        expect(tasks.length).toBeLessThanOrEqual(5);
        for (const t of tasks) expect(verifyTask(t, f)).toBe(true);
      }
    const first = scaleSet(f, "base", 0)[0];
    expect(first.kind).toBe("choice");
    if (first.kind === "choice") {
      expect(first.options.find((o) => o.id === first.answer.optionId)?.value).toBe(1000);
      expect(first.options.map((o) => o.value)).toContain(100);
    }
    // reverse calculation: 500 m → 2 cm
    const back = scaleSet(f, "base", 0)[1];
    expect(back.kind === "number" && back.answer.value).toBe(2);
  });
  it("parses distances in questions", () => {
    expect(parseDistanceQuestion("Wie weit sind 4 cm?")).toEqual({ value: 4, unit: "cm" });
    expect(parseDistanceQuestion("How many cm are 500 m?")).toEqual({ value: 500, unit: "m" });
    expect(parseDistanceQuestion("1,5 km sind wie viele cm?")).toEqual({ value: 1.5, unit: "km" });
    expect(parseDistanceQuestion("Was kostet die Karte?")).toBeNull();
  });
});

describe("test summary", () => {
  const row = (format: "text" | "diagram" | "practice", phase: "learn" | "recall", correct: boolean, elapsedMs = 4000, confidence: number | null = null) => ({
    format,
    phase,
    correct,
    elapsedMs,
    confidence,
  });
  it("counts direct and recall answers per format and the median time", () => {
    const s = summarizeTest([
      row("text", "learn", true, 3000),
      row("text", "learn", false, 5000),
      row("text", "learn", true, 7000),
      row("text", "recall", true),
      row("diagram", "learn", false),
    ]);
    const text = s.formats.find((f) => f.format === "text")!;
    expect(text.direct).toEqual({ correct: 2, total: 3 });
    expect(text.recall).toEqual({ correct: 1, total: 1 });
    expect(text.medianSeconds).toBe(5);
    expect(s.formats.find((f) => f.format === "practice")!.medianSeconds).toBeNull();
  });
  it("describes how clear the difference is", () => {
    const hits = (t: number, d: number, p: number) =>
      (["text", "diagram", "practice"] as const).flatMap((f, i) => [0, 1, 2, 3].map((k) => row(f, "learn", k < [t, d, p][i])));
    expect(summarizeTest(hits(4, 2, 1)).spread).toBe("clear");
    expect(summarizeTest(hits(3, 2, 2)).spread).toBe("narrow");
    expect(summarizeTest(hits(3, 3, 1)).spread).toBe("none");
  });
  it("splits confident and unsure answers; unrated answers are left out", () => {
    const s = summarizeTest([row("text", "learn", true, 1, 5), row("text", "learn", false, 1, 4), row("text", "learn", true, 1, 1), row("text", "learn", false, 1, 3), row("text", "learn", true)]);
    expect(s.calibration).toEqual({ rated: 4, sureRight: 1, sureWrong: 1, unsureRight: 1, unsureWrong: 0 });
  });
});
