import { describe, expect, it } from "vitest";
import * as ref from "../../../../reference/decision.mts";
import { decide, preferred, reasonFor, type Round, type Observation } from "@/domain/learning";

describe("decide – parity with reference/decision.mts", () => {
  it("returns identical results for every valid round up to 5 questions", () => {
    let checked = 0;
    for (const kind of ["now", "review"] as const)
      for (let total = 1; total <= 5; total++)
        for (let correct = 0; correct <= total; correct++)
          for (const stage of [0, 1, 2] as const)
            for (const confidentError of [false, true])
              for (const assisted of [false, true]) {
                const r: Round = { kind, total, correct, stage, confidentError, assisted };
                if (confidentError && correct === total) {
                  expect(() => decide(r)).toThrow(RangeError);
                  expect(() => ref.decide(r)).toThrow(RangeError);
                  continue;
                }
                expect(decide(r)).toEqual(ref.decide(r));
                checked++;
              }
    expect(checked).toBeGreaterThan(300);
  });

  it("4 of 5: confident error leads to contrast, unsure error to transfer (T05)", () => {
    const base: Round = { kind: "now", correct: 4, total: 5, stage: 0, confidentError: false, assisted: false };
    expect(decide(base)).toEqual({ action: "transfer", stage: 0, afterDays: 1 });
    expect(decide({ ...base, confidentError: true })).toEqual({ action: "contrast", stage: 0, afterDays: 1 });
    expect(reasonFor({ ...base, confidentError: true })).toBe("confident_error");
  });

  it("help before answering has priority (T06)", () => {
    expect(decide({ kind: "now", correct: 5, total: 5, stage: 0, confidentError: false, assisted: true }).action).toBe("retry_unaided");
  });
});

describe("preferred – parity", () => {
  const series = (format: Observation["format"], retained: number, n = 3) =>
    Array.from({ length: n }, (_, i) => ({ session: `${format}${i}`, topic: "map", level: "A", format, retained, eligible: true }));
  it("matches the reference on the documented cases", () => {
    const text = series("text", 0.6);
    const cases = [series("diagram", 1, 2), series("diagram", 0.74), series("diagram", 0.75), series("diagram", 0.6)];
    for (const c of cases) expect(preferred([...text, ...c], "map", "A")).toBe(ref.preferred([...text, ...c], "map", "A"));
    expect(preferred([...text, ...series("diagram", 0.75)], "map", "A")).toBe("diagram");
  });
  it("spec example: 80/60/100 vs 60/60/60 recommends the sketch", () => {
    const rows: Observation[] = [
      ...[0.8, 0.6, 1].map((r, i) => ({ session: `d${i}`, topic: "t", level: "A", format: "diagram" as const, retained: r, eligible: true })),
      ...series("text", 0.6).map((r) => ({ ...r, topic: "t" })),
    ];
    expect(preferred(rows, "t", "A")).toBe("diagram");
  });
});
