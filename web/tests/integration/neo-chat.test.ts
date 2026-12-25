import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useTempData } from "../helpers/env";
import { areaWithFixture } from "../helpers/flow";
import { chatWithNeo } from "@/server/services/neo-chat";
import { setFakeResponder, setFakeState, fakeCalls } from "@/server/ai/fake";

let env: ReturnType<typeof useTempData>;
beforeEach(() => (env = useTempData()));
afterEach(() => env.cleanup());

const say = (content: string, path = "/", extra: { role: "user" | "neo"; content: string }[] = []) =>
  chatWithNeo({ messages: [...extra, { role: "user", content }], path, locale: "de" });

describe("Neo chat", () => {
  it("without a model Neo still answers small talk by rules", async () => {
    const r = await say("Hallo Neo!");
    expect(r).toMatchObject({ kind: "smalltalk", intent: "greeting", source: "rules" });
    expect((await say("Erklär mir Photosynthese")).kind).toBe("offline");
  });

  it("answers 'Was steht heute an?' from real data, with and without a model", async () => {
    const fresh = await say("Was steht heute an?");
    expect(fresh).toMatchObject({ kind: "status", intent: "today", source: "data" });
    expect(fresh.text).toContain("Lernbereich an");
    expect(fresh.text).toContain("Wochenziel: 0 von 3");
    expect(fresh.link?.href).toBe("/areas");

    const { area } = await areaWithFixture([1]);
    setFakeState("online");
    setFakeResponder(() => "darf nicht gefragt werden");
    const before = fakeCalls.length;
    const r = await say("hey was steht an", "/");
    expect(r.source).toBe("data");
    expect(r.text).toContain(area.title);
    expect(fakeCalls.length).toBe(before);
  });

  it("answers points, weekly goal, start format and date from data", async () => {
    expect((await say("Wie viele Punkte habe ich?")).text).toMatch(/^Du hast 0 Punkte und bist auf Level 1/);
    expect((await say("Wochenziel?")).text).toContain("Ein Tag zählt");
    const f = await say("Was ist mein Startformat?");
    expect(f.text).toContain("noch kein Startformat");
    expect(f.link?.href).toBe("/profile/test");
    expect((await say("Welcher Tag ist heute?")).text).toMatch(/^Heute ist /);
    expect((await chatWithNeo({ messages: [{ role: "user", content: "What should I do today?" }], path: "/", locale: "en" })).text).toContain("Nothing is planned yet");
  });

  it("gives the model today's plan as context", async () => {
    setFakeState("online");
    setFakeResponder(() => JSON.stringify({ thinking: "x", kind: "tip", answer: "Mach Pausen.", evidence: [] }));
    await say("Ich bin müde");
    expect(fakeCalls.at(-1)![1].content).toContain("Today's plan");
  });

  it("without a model a course question shows found excerpts with their page", async () => {
    const { area } = await areaWithFixture([1]);
    const r = await say("Wie viele Meter entspricht ein Zentimeter auf der Wanderkarte?", `/areas/${area.id}`);
    expect(r.kind).toBe("course");
    expect(r.source).toBe("search");
    expect(r.evidence[0]).toMatchObject({ pageNo: 1, documentName: "Massstab.pdf" });
  });

  it("with a model: thinks first, answers small talk and passes context and history", async () => {
    setFakeState("online");
    setFakeResponder(() => JSON.stringify({ thinking: "Begrüssung, freundlich antworten.", kind: "smalltalk", answer: "Hallo! Schön, dich zu sehen.", evidence: [] }));
    const r = await say("hoi", "/", [
      { role: "user", content: "Ich heisse Mia" },
      { role: "neo", content: "Freut mich!" },
    ]);
    expect(r).toMatchObject({ kind: "smalltalk", text: "Hallo! Schön, dich zu sehen.", thinking: "Begrüssung, freundlich antworten.", source: "model" });
    const prompt = fakeCalls.at(-1)!;
    expect(prompt[0].content).toContain("You are Neo");
    expect(prompt[1].content).toContain("Learner: Ich heisse Mia");
    expect(prompt[1].content).toContain("Current page: “Heute”");
  });

  it("course answers need verified quotes from the learner's pages", async () => {
    const { area } = await areaWithFixture([1]);
    setFakeState("online");
    const q = "Wie viele Meter sind ein Zentimeter auf der Wanderkarte?";
    const quote = "Ein Zentimeter auf der Karte entspricht 250 Metern in der Natur.";
    setFakeResponder((m) => {
      const id = Number(/chunkId="(\d+)"/.exec(m[1].content)![1]);
      return JSON.stringify({ thinking: "Steht im Text.", kind: "course", answer: "Ein Zentimeter sind 250 Meter.", evidence: [{ chunkId: id, quote }] });
    });
    const ok = await say(q, `/areas/${area.id}`);
    expect(ok.kind).toBe("course");
    expect(ok.evidence[0]).toMatchObject({ pageNo: 1, quote });
    // an invented quote is not shown as fact
    setFakeResponder(() => JSON.stringify({ thinking: "x", kind: "course", answer: "Erfunden.", evidence: [{ chunkId: 999999, quote: "Gibt es nicht." }] }));
    const bad = await say(q, `/areas/${area.id}`);
    expect(bad.kind).toBe("missing");
    expect(bad.text).toBeUndefined();
    // course without evidence is missing as well
    setFakeResponder(() => JSON.stringify({ thinking: "x", kind: "course", answer: "Weiss ich so.", evidence: [] }));
    expect((await say("Was ist die Hauptstadt von Peru?")).kind).toBe("missing");
  });

  it("on a learning task Neo gets no passages, so it cannot reveal solutions", async () => {
    await areaWithFixture([1]);
    setFakeState("online");
    setFakeResponder(() => JSON.stringify({ thinking: "Nur ermutigen.", kind: "tip", answer: "Lies die Frage nochmals langsam.", evidence: [] }));
    await say("Wie viele Meter sind ein Zentimeter auf der Wanderkarte?", "/learn/abc");
    const prompt = fakeCalls.at(-1)!;
    expect(prompt[1].content).toContain("Passages: none found.");
    expect(prompt[0].content).toContain("never content answers");
  });

  it("a broken model reply falls back to the rules", async () => {
    setFakeState("online");
    setFakeResponder(() => "kein JSON");
    expect((await say("Danke!")).intent).toBe("thanks");
  });
});
