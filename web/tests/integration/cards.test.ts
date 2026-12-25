import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createArea, updateArea } from "@/server/services/areas";
import { dashboard, recommend } from "@/server/services/dashboard";
import { importPdf } from "@/server/services/documents";
import { progressStats } from "@/server/services/progress";
import { createSession, getSessionView, requestHelp, submitAttempt, switchFormat } from "@/server/services/sessions";
import { approveDrafts, draftClozeItems, listItems, proposeTopics, setItemStatus, updateTopic } from "@/server/services/topics";
import { useTempData } from "../helpers/env";
import { biologyPdf } from "../helpers/biology-pdf";

/** The whole way with own material and without a language model. */
describe("question cards from own material", () => {
  let data: ReturnType<typeof useTempData>;
  beforeEach(() => {
    data = useTempData();
  });
  afterEach(() => data.cleanup());

  async function topic() {
    const area = createArea({ title: "Biology", kind: "exam", description: null, examAt: null, examType: "unit_test" });
    await importPdf(area.id, { name: "Biology.pdf", bytes: await biologyPdf() });
    const { topics } = await proposeTopics(area.id, { locale: "en" });
    updateTopic(topics[0].id, { status: "confirmed" });
    return { area, id: topics[0].id };
  }
  let n = 0;
  function answerAll(sessionId: string, right: (position: number) => boolean, confidence: number | null = null) {
    const cards = new Map(listItems(topicId).map((i) => [i.id, i]));
    let round = null;
    for (const q of getSessionView(sessionId).questions as unknown as Array<{ id: string; position: number; itemId: string }>) {
      const key = cards.get(q.itemId)!.answerIndex;
      const index = right(q.position) ? key : (key + 1) % 4;
      round = submitAttempt({ requestId: `r${n++}`, questionId: q.id, answer: { index }, confidence, elapsedMs: 10 }).round;
    }
    return round!;
  }
  let topicId = "";

  it("creates drafts with evidence, uses them only after approval", async () => {
    topicId = (await topic()).id;
    expect(() => createSession(topicId, { kind: "now" })).toThrow("no_tasks");
    expect(draftClozeItems(topicId)).toEqual({ created: 8, rejected: 0 });
    expect(() => createSession(topicId, { kind: "now" })).toThrow("no_tasks");
    expect(listItems(topicId).every((i) => i.origin === "cloze" && i.status === "draft")).toBe(true);
    expect(approveDrafts(topicId)).toBe(8);
    const view = createSession(topicId, { kind: "now", format: "diagram" });
    // cards look the same in every format, so the unit does not claim another one
    expect(view.session).toMatchObject({ format: "text", cards: true });
    expect(view.questions).toHaveLength(5);
    expect(view.questions[0]).toMatchObject({ source: { documentName: "Biology.pdf", pageNo: 1 } });
    // the answer key is not part of the unanswered question
    expect(JSON.stringify(view.questions[0])).not.toMatch(/answerIndex|correctLabel|quote/);
    expect(switchFormat(view.session.id, "practice").session.format).toBe("text");
    // asking again does not repeat sentences, not even discarded ones
    setItemStatus(listItems(topicId)[0].id, "rejected");
    const before = listItems(topicId).map((i) => i.quote);
    draftClozeItems(topicId);
    expect(new Set(listItems(topicId).map((i) => i.quote)).size).toBe(listItems(topicId).length);
    expect(listItems(topicId).length).toBeGreaterThanOrEqual(before.length);
  });

  it("brings missed cards back first and never recommends another format", async () => {
    topicId = (await topic()).id;
    draftClozeItems(topicId);
    approveDrafts(topicId);
    const first = createSession(topicId, { kind: "now" });
    const round = answerAll(first.session.id, (p) => p !== 2 && p !== 4);
    expect(round).toMatchObject({ nextAction: "simplify", nextVariant: "simplify", reason: "below_80_cards", correct: 3, suggestedFormat: null });
    const ids = (v: { questions: unknown[] }) => (v.questions as Array<{ itemId: string }>).map((q) => q.itemId);
    const second = createSession(topicId, { kind: "now", variant: round.nextVariant, previousId: first.session.id });
    expect(ids(second).slice(0, 2)).toEqual([ids(first)[1], ids(first)[3]]);
    expect(dashboard().recommendation).toMatchObject({ cards: true, reason: "below_80_cards", correct: 3, total: 5 });
    const stats = progressStats();
    expect(stats.byFormat.every((f) => f.sessions === 0)).toBe(true);
    expect(stats.comparisons[0]).toMatchObject({ cards: true, recommendation: null });
  });

  it("gives the first letter as a hint", async () => {
    topicId = (await topic()).id;
    draftClozeItems(topicId);
    approveDrafts(topicId);
    const q = createSession(topicId, { kind: "now" }).questions[0] as unknown as { id: string; itemId: string };
    const card = listItems(topicId).find((i) => i.id === q.itemId)!;
    expect(requestHelp(q.id, "hint")).toMatchObject({ hintKey: "hint.firstLetter", hintParams: { letter: card.options[card.answerIndex][0].toUpperCase() }, assisted: true });
  });

  it("keeps the kind of test only for tests", async () => {
    const { area } = await topic();
    expect(area.examType).toBe("unit_test");
    expect(updateArea(area.id, { examType: "final" }).examType).toBe("final");
    expect(updateArea(area.id, { kind: "topic" }).examType).toBeNull();
  });
});

describe("next step across topics", () => {
  const r = (topicId: string, action: string) => ({ topicId, action });
  it("stays with the last topic while it has mistakes", () => expect(recommend([r("a", "simplify"), r("b", "contrast")])).toEqual(r("a", "simplify")));
  it("returns to the topic whose mistakes waited longest", () => {
    expect(recommend([r("a", "transfer"), r("b", "contrast"), r("c", "simplify"), r("c", "transfer")])).toEqual(r("c", "simplify"));
  });
  it("ignores mistakes that were solved later", () => expect(recommend([r("a", "transfer"), r("b", "transfer"), r("b", "contrast")])).toEqual(r("a", "transfer")));
  it("has nothing to say without results", () => expect(recommend([])).toBeNull());
});
