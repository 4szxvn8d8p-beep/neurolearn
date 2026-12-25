import { describe, expect, it } from "vitest";
import { BLANK, clozeDrafts, sentencesOf } from "@/domain/practice/cloze";
import { pickItems, type ItemHistory } from "@/domain/practice/select";

const BIOLOGY = `Photosynthesis
Photosynthesis is the process by which green plants use sunlight to make food.
The process takes place in small structures called chloroplasts. Chloroplasts
contain a green pigment called chlorophyll, which absorbs light energy.
Plants take in carbon dioxide from the air through tiny openings called
stomata. Water is absorbed by the roots and travels up the stem to the leaves.
During the light reactions, water molecules are split and oxygen is released.
Cellular respiration
Cellular respiration releases the energy stored in glucose. It happens in the
mitochondria of the cell. An enzyme is a protein that speeds up a chemical reaction.
• The nucleus is the control center of the cell.
• Ribosomes are the structures that build proteins.`;

describe("fill-in tasks from the source", () => {
  const drafts = clozeDrafts([{ chunkId: 7, text: BIOLOGY }], { language: "en" });

  it("asks for terms that stand in the quoted sentence", () => {
    expect(drafts).toHaveLength(8);
    for (const d of drafts) {
      expect(d.chunkId).toBe(7);
      expect(BIOLOGY.replace(/\s+/g, " ")).toContain(d.quote);
      expect(d.prompt.split(BLANK)).toHaveLength(2);
      const filled = d.prompt.replace(/^A\/an /, "An ").replace(BLANK, d.options[d.answerIndex]);
      expect(filled).toBe(d.quote);
    }
    expect(drafts.map((d) => d.options[d.answerIndex])).toEqual(expect.arrayContaining(["Photosynthesis", "chloroplasts", "chlorophyll", "stomata"]));
  });
  it("offers four different options, wrong ones from the material and not from the sentence", () => {
    for (const d of drafts) {
      expect(new Set(d.options.map((o) => o.toLowerCase())).size).toBe(4);
      d.options.forEach((o, i) => {
        expect(BIOLOGY.toLowerCase()).toContain(o.toLowerCase());
        if (i !== d.answerIndex) expect(d.quote.toLowerCase().split(/\W+/)).not.toContain(o.toLowerCase());
      });
    }
    // the right answer is not always in the same place
    expect(new Set(drafts.map((d) => d.answerIndex)).size).toBeGreaterThan(1);
  });
  it("is stable and skips sentences that already have a task", () => {
    expect(clozeDrafts([{ chunkId: 7, text: BIOLOGY }], { language: "en" })).toEqual(drafts);
    const more = clozeDrafts([{ chunkId: 7, text: BIOLOGY }], { language: "en", skip: drafts.map((d) => d.quote) });
    expect(more.some((m) => drafts.some((d) => d.quote === m.quote))).toBe(false);
  });
  it("counts a sentence in overlapping passages once", () => {
    const twice = clozeDrafts([{ chunkId: 1, text: BIOLOGY }, { chunkId: 2, text: BIOLOGY }], { language: "en", max: 50 });
    expect(new Set(twice.map((d) => d.quote)).size).toBe(twice.length);
  });
  it("does not give the answer away with a or an", () => {
    const d = clozeDrafts([{ chunkId: 1, text: BIOLOGY }], { language: "en", max: 50 }).find((x) => x.options[x.answerIndex] === "enzyme");
    expect(d?.prompt).toMatch(/^A\/an _____ is a protein/);
  });
  it("asks for nouns in German", () => {
    const text =
      "Die Photosynthese ist ein Vorgang in den Blättern grüner Pflanzen. Die Chloroplasten enthalten den grünen Farbstoff Chlorophyll. Durch die Spaltöffnungen gelangt Kohlendioxid in das Blatt. Die Wurzeln nehmen Wasser aus dem Boden auf. Bei der Zellatmung wird Energie aus Glukose freigesetzt.";
    const out = clozeDrafts([{ chunkId: 1, text }], { language: "de" });
    expect(out.length).toBeGreaterThanOrEqual(4);
    for (const d of out) for (const o of d.options) expect(o).toMatch(/^\p{Lu}/u);
  });
  it("creates nothing from headings, lists of numbers or too little text", () => {
    expect(clozeDrafts([{ chunkId: 1, text: "Chapter 3\n12 34 56\nMap scale 1 : 25 000" }], { language: "en" })).toEqual([]);
    expect(clozeDrafts([{ chunkId: 1, text: "The nucleus is the control center of the cell." }], { language: "en" })).toEqual([]);
    expect(clozeDrafts([], { language: "en" })).toEqual([]);
  });
  it("keeps abbreviations inside a sentence", () => {
    expect(sentencesOf("Dr. Smith studied the U.S. Constitution. He wrote a book.")).toEqual(["Dr. Smith studied the U.S. Constitution.", "He wrote a book."]);
  });
});

describe("order of question cards", () => {
  const items = ["a", "b", "c", "d"].map((id) => ({ id }));
  const h = (o: Record<string, [number, boolean, boolean?]>) => new Map<string, ItemHistory>(Object.entries(o).map(([k, [lastAt, correct, assisted]]) => [k, { lastAt, correct, assisted: assisted ?? false }]));
  const ids = (variant: string, hist: Map<string, ItemHistory>, n = 4) => pickItems(items, hist, variant, n).map((i) => i.id);

  it("starts in the given order", () => expect(ids("base", new Map(), 2)).toEqual(["a", "b"]));
  it("brings missed and assisted tasks first after mistakes", () => {
    expect(ids("simplify", h({ a: [1, true], b: [2, false], c: [3, true, true] }))).toEqual(["b", "c", "d", "a"]);
  });
  it("prefers new tasks after a good round", () => expect(ids("transfer", h({ a: [5, true], b: [2, true] }))).toEqual(["c", "d", "b", "a"]));
  it("reviews what was practiced before", () => expect(ids("review", h({ c: [2, true], b: [9, false] }))).toEqual(["c", "b", "a", "d"]));
});
