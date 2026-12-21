import { eq } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { questions, topics } from "@/server/db/schema";
import { createArea } from "@/server/services/areas";
import { importPdf, setSelectedPages } from "@/server/services/documents";
import { proposeTopics, updateTopic } from "@/server/services/topics";
import { fixtureBytes } from "./env";

/** Area with Massstab.pdf; `pages` limits the selection. */
export async function areaWithFixture(pages: number[] = [1, 2], title = "Geografieprüfung") {
  const area = createArea({ title, kind: "exam", description: null, examAt: null });
  const { document } = await importPdf(area.id, { name: "Massstab.pdf", bytes: fixtureBytes() });
  setSelectedPages(document.id, pages);
  return { area, document };
}

export async function confirmedScaleTopic(pages: number[] = [1]) {
  const { area, document } = await areaWithFixture(pages);
  await proposeTopics(area.id, { locale: "de" });
  const topic = getDb().select().from(topics).where(eq(topics.areaId, area.id)).all().find((t) => t.scaleDenominator === 25000)!;
  updateTopic(topic.id, { status: "confirmed" });
  return { area, document, topic };
}

export function keyOf(questionId: string) {
  return getDb().select().from(questions).where(eq(questions.id, questionId)).get()!;
}

/** A wrong answer of the same shape. */
export function wrongAnswer(questionId: string): Record<string, unknown> {
  const q = keyOf(questionId);
  const key = q.answer as Record<string, unknown>;
  if (q.kind === "choice") {
    const opts = (q.public as { options: Array<{ id: string }> }).options;
    return { optionId: opts.find((o) => o.id !== key.optionId)!.id };
  }
  if (q.kind === "number") return { value: Number(key.value) + 1 };
  if (q.kind === "match") {
    const pairs = key.pairs as Record<string, string>;
    const ls = Object.keys(pairs);
    return { pairs: Object.fromEntries(ls.map((l, i) => [l, pairs[ls[(i + 1) % ls.length]]])) };
  }
  return { index: (Number(key.index) + 1) % 4 };
}

export const rightAnswer = (questionId: string) => keyOf(questionId).answer as Record<string, unknown>;
