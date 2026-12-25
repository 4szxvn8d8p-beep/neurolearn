import { describe, expect, it } from "vitest";
import { parseAnswerNumber, parseDistanceQuestion, parseScaleFacts, scaleSet, verifyTask, type Variant } from "@/domain/learning";
import { en } from "@/i18n/en";
import { lookup } from "@/i18n";
import { textLang } from "@/lib/text-lang";

const trail = "Trail Map\nScale 1 : 24,000\n1 inch on the map = 24,000 inches in real life\nOne inch on the map equals 2,000 feet in real life.";
const overview = "Overview Map\nScale 1 : 126,720\nOne inch on the map equals 2 miles in real life.";

describe("US customary map scales", () => {
  it("reads feet and miles per inch", () => {
    expect(parseScaleFacts(trail).facts).toEqual({ denominator: 24000, metersPerCm: 240, us: { per: 2000, ground: "ft" } });
    expect(parseScaleFacts(overview).facts?.us).toEqual({ per: 2, ground: "mi" });
    expect(parseScaleFacts("Map with a scale of 1:63,360").facts?.us).toEqual({ per: 1, ground: "mi" });
  });
  it("derives the ratio when only inches and feet or miles are given", () => {
    expect(parseScaleFacts("Map scale: 1 inch = 2,000 feet").facts?.denominator).toBe(24000);
    expect(parseScaleFacts("On this map, 1 in. = 2.5 miles").facts).toMatchObject({ denominator: 158400, us: { per: 2.5, ground: "mi" } });
    expect(parseScaleFacts("The board is 1 inch thick and 6 feet long.").facts).toBeNull();
  });
  it("rejects contradictions but accepts the usual rounding on US maps", () => {
    expect(parseScaleFacts("Scale 1 : 24,000. One inch equals 3,000 feet.").warning).toBe("inconsistent");
    expect(parseScaleFacts("Scale 1 : 250,000. One inch equals about 4 miles.").facts?.denominator).toBe(250000);
  });
  it("keeps metric material metric", () => {
    expect(parseScaleFacts("Scale 1 : 24 000. 1 cm = 240 m").facts?.us).toBeUndefined();
    expect(parseScaleFacts("Massstab 1 : 24 000").facts?.us).toBeUndefined();
    expect(parseScaleFacts("Scale 1 : 25,000").facts?.us).toBeUndefined();
  });
  it("generates only verified tasks whose texts exist, 4 in → 8,000 ft first", () => {
    for (const text of [trail, overview, "Scale 1 : 63,360, one inch equals one mile", "Map scale: 1 inch = 20 feet"]) {
      const f = parseScaleFacts(text).facts!;
      for (const v of ["base", "contrast", "simplify", "transfer", "retry_unaided", "switch_format", "review"] as Variant[])
        for (let seed = 0; seed < 8; seed++)
          for (const t of scaleSet(f, v, seed)) {
            expect(verifyTask(t, f), `${text} ${v} ${seed} ${t.key}`).toBe(true);
            const mis = t.kind === "choice" ? Object.values(t.misconceptions) : [];
            for (const k of [t.promptKey, t.hintKey, ...t.steps.map((s) => s.key), ...mis]) expect(typeof lookup(en, k), k).toBe("string");
          }
    }
    const first = scaleSet(parseScaleFacts(trail).facts!, "base", 0)[0];
    expect(first.kind === "choice" && first.options.find((o) => o.id === first.answer.optionId)).toMatchObject({ value: 8000, unit: "ft" });
  });
  it("understands distance questions; 'in' as a preposition is not a unit", () => {
    expect(parseDistanceQuestion("How far is 4 inches on the trail map?")).toEqual({ value: 4, unit: "in" });
    expect(parseDistanceQuestion("How far is 2.5 in?")).toEqual({ value: 2.5, unit: "in" });
    expect(parseDistanceQuestion("How many inches is 8,000 feet?")).toEqual({ value: 8000, unit: "ft" });
    expect(parseDistanceQuestion("1.5 miles is how many inches?")).toEqual({ value: 1.5, unit: "mi" });
    expect(parseDistanceQuestion("Wie weit sind 4 Zoll?")).toEqual({ value: 4, unit: "in" });
    expect(parseDistanceQuestion("What is on page 3 in the book?")).toBeNull();
  });
  it("reads typed numbers the way the language writes them", () => {
    expect(parseAnswerNumber("8,000", "en")).toBe(8000);
    expect(parseAnswerNumber("2.5", "en")).toBe(2.5);
    expect(parseAnswerNumber("2,5", "en")).toBe(2.5);
    expect(parseAnswerNumber("2,5", "de")).toBe(2.5);
    expect(parseAnswerNumber("1 000", "de")).toBe(1000);
    expect(parseAnswerNumber("abc", "en")).toBeNull();
    expect(parseAnswerNumber(" ", "en")).toBeNull();
  });
  it("marks passages with their own language", () => {
    expect(textLang(trail)).toBe("en");
    expect(textLang("Ein Zentimeter auf der Karte entspricht 250 Metern in der Natur.")).toBe("de");
  });
});
