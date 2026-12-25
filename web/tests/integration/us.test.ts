import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createArea } from "@/server/services/areas";
import { importPdf, setSelectedPages } from "@/server/services/documents";
import { proposeTopics, updateTopic } from "@/server/services/topics";
import { askCoach } from "@/server/services/coach";
import { createSession } from "@/server/services/sessions";
import { getProfileView } from "@/server/services/profile";
import { useTempData } from "../helpers/env";

const bytes = () => new Uint8Array(fs.readFileSync(path.resolve(__dirname, "../../../fixtures/Map-Scale.pdf")));

describe("US worksheet", () => {
  let data: ReturnType<typeof useTempData>;
  beforeEach(() => {
    data = useTempData();
  });
  afterEach(() => data.cleanup());

  async function area() {
    const a = createArea({ title: "Geography test", kind: "exam", description: null, examAt: null });
    const { document } = await importPdf(a.id, { name: "Map-Scale.pdf", bytes: bytes() });
    setSelectedPages(document.id, [1, 2]);
    return a;
  }
  const ask = (areaId: string, question: string) => askCoach({ areaId, question, mode: "ask", locale: "en" });

  it("starts new profiles in English", () => {
    expect(getProfileView().profile.locale).toBe("en");
  });
  it("answers in feet and miles with the matching passage", async () => {
    const a = await area();
    const trail = await ask(a.id, "How far is 4 inches on the trail map?");
    expect(trail).toMatchObject({ status: "supported", calculation: { result: { value: 8000, unit: "ft" }, per: 2000, mapUnit: "in" } });
    expect(trail.evidence[0]).toMatchObject({ pageNo: 1, quote: "One inch on the map equals 2,000 feet in real life." });
    const overview = await ask(a.id, "How many inches is 8 miles on the overview map?");
    expect(overview).toMatchObject({ calculation: { result: { value: 4, unit: "in" } } });
    expect(overview.evidence[0].pageNo).toBe(2);
    // metric questions stay possible, two maps without a name need a follow-up question
    expect((await ask(a.id, "How far is 4 cm on the trail map?")).calculation?.result).toEqual({ value: 960, unit: "m" });
    expect((await ask(a.id, "How far is 4 inches?")).status).toBe("clarify");
  });
  it("creates topics and units in US units", async () => {
    const a = await area();
    const { topics } = await proposeTopics(a.id, { locale: "en" });
    expect(topics.map((t) => t.title).sort()).toEqual(["Overview Map (1 : 126,720)", "Trail Map (1 : 24,000)"]);
    const miles = topics.find((t) => t.title.startsWith("Overview"))!;
    updateTopic(miles.id, { status: "confirmed" });
    const view = createSession(miles.id, { kind: "now", format: "text" });
    expect(view.facts?.map).toEqual({ unit: "in", per: 2, ground: "mi" });
    expect(view.questions).toHaveLength(5);
  });
});
