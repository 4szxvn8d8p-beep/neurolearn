import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useTempData } from "../helpers/env";
import { makePdf } from "../helpers/pdf";
import { areaWithFixture } from "../helpers/flow";
import { createArea } from "@/server/services/areas";
import { importPdf } from "@/server/services/documents";
import { ftsQuery, queryTerms, retrieveContext } from "@/server/search/retrieve";

let env: ReturnType<typeof useTempData>;
beforeEach(() => (env = useTempData()));
afterEach(() => env.cleanup());

describe("retrieveContext (Auftrag 06)", () => {
  it("page 1 restriction excludes page 2 and other areas", async () => {
    const { area } = await areaWithFixture([1]);
    const other = createArea({ title: "Fremd", kind: "subject", description: null, examAt: null });
    await importPdf(other.id, { name: "fremd.pdf", bytes: await makePdf(["Massstab 1 : 100 000\nEin Zentimeter entspricht 1000 Metern. Karte der Schweiz."]) });
    const hits = retrieveContext({ areaId: area.id, question: "Massstab Karte Zentimeter Meter" });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.length).toBeLessThanOrEqual(5);
    for (const h of hits) {
      expect(h.pageNo).toBe(1);
      expect(h.documentName).toBe("Massstab.pdf");
      expect(h.body).not.toContain("1000 Metern");
      expect(h.body).not.toContain("entspricht 500 Metern");
      expect(typeof h.chunkId).toBe("number");
    }
    const otherHits = retrieveContext({ areaId: other.id, question: "Massstab" });
    expect(otherHits.every((h) => h.body.includes("1 : 100 000"))).toBe(true);
  });

  it("both pages selected returns both, ordered by bm25", async () => {
    const { area } = await areaWithFixture([1, 2]);
    const hits = retrieveContext({ areaId: area.id, question: "Wanderkarte" });
    expect(hits[0].pageNo).toBe(1);
  });

  it("builds a safe FTS query from quoted terms", () => {
    expect(ftsQuery(queryTerms('Was ist "OR" NEAR( Massstab'))).toBe('"near" OR "massstab" OR "scale" OR "echelle"');
    expect(ftsQuery(queryTerms("Wie ist es?"))).toBeNull();
  });

  it("finds German terms from an English or French question via the glossary", async () => {
    const { area } = await areaWithFixture([1]);
    expect(retrieveContext({ areaId: area.id, question: "What does the scale mean?" }).length).toBeGreaterThan(0);
    expect(retrieveContext({ areaId: area.id, question: "Que signifie l'échelle ?" }).length).toBeGreaterThan(0);
  });
});
