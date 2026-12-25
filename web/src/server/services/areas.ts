import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "../db/client";
import { areas, documents, reviews, sessions, topics } from "../db/schema";
import { AppError, notFound } from "../errors";
import { newId } from "../ids";
import { now } from "../clock";
import { removeStored } from "../files/storage";
import type { z } from "zod";
import type { AreaCreate, AreaPatch } from "../validation";

export type AreaRow = typeof areas.$inferSelect;

function dateToMs(d: string | null | undefined): number | null {
  if (!d) return null;
  return Date.parse(`${d}T12:00:00Z`);
}

export function listAreas() {
  const db = getDb();
  const rows = db.select().from(areas).where(eq(areas.state, "active")).orderBy(desc(areas.updatedAt)).all();
  return rows.map((a) => ({ ...a, ...areaCounts(a.id) }));
}

export function areaCounts(areaId: string) {
  const db = getDb();
  const doc = db
    .select({ n: sql<number>`count(*)` })
    .from(documents)
    .where(and(eq(documents.areaId, areaId), eq(documents.state, "ready")))
    .get();
  const top = db
    .select({ n: sql<number>`count(*)`, confirmed: sql<number>`sum(case when ${topics.status} = 'confirmed' then 1 else 0 end)` })
    .from(topics)
    .where(eq(topics.areaId, areaId))
    .get();
  const topicIds = db.select({ id: topics.id }).from(topics).where(eq(topics.areaId, areaId)).all().map((t) => t.id);
  const rev = topicIds.length
    ? db.select({ n: sql<number>`count(*)` }).from(reviews).where(inArray(reviews.topicId, topicIds)).get()
    : { n: 0 };
  const done = topicIds.length
    ? db
        .select({ n: sql<number>`count(*)` })
        .from(sessions)
        .where(and(inArray(sessions.topicId, topicIds), sql`${sessions.finishedAt} is not null`))
        .get()
    : { n: 0 };
  return {
    documentCount: doc?.n ?? 0,
    topicCount: top?.n ?? 0,
    confirmedTopicCount: top?.confirmed ?? 0,
    reviewCount: rev?.n ?? 0,
    finishedSessionCount: done?.n ?? 0,
  };
}

export function getArea(id: string): AreaRow {
  const a = getDb().select().from(areas).where(eq(areas.id, id)).get();
  if (!a) throw notFound("area_not_found");
  if (a.state === "deleting") throw new AppError("area_locked", 423, true);
  return a;
}

export function createArea(input: z.infer<typeof AreaCreate>, opts: { isExample?: boolean } = {}) {
  const t = now();
  const row = {
    id: newId(),
    kind: input.kind,
    title: input.title,
    description: input.description || null,
    examAt: dateToMs(input.examAt),
    examType: input.kind === "exam" ? (input.examType ?? null) : null,
    isExample: opts.isExample ?? false,
    createdAt: t,
    updatedAt: t,
  };
  getDb().insert(areas).values(row).run();
  return getArea(row.id);
}

export function updateArea(id: string, input: z.infer<typeof AreaPatch>) {
  getArea(id);
  const patch: Partial<AreaRow> = { updatedAt: now() };
  if (input.title !== undefined) patch.title = input.title;
  if (input.kind !== undefined) patch.kind = input.kind;
  if (input.description !== undefined) patch.description = input.description || null;
  if (input.examAt !== undefined) patch.examAt = dateToMs(input.examAt);
  if (input.examType !== undefined) patch.examType = input.examType;
  if (input.kind !== undefined && input.kind !== "exam") patch.examType = null;
  getDb().update(areas).set(patch).where(eq(areas.id, id)).run();
  return getArea(id);
}

export function touchArea(id: string) {
  getDb().update(areas).set({ updatedAt: now() }).where(eq(areas.id, id)).run();
}

/**
 * Deletion (spec page 11): lock first, remove files, then delete the records.
 * FTS rows are removed by the chunk delete trigger. On failure the area stays
 * locked and the job resumes on the next call.
 */
export function deleteArea(id: string) {
  const db = getDb();
  const a = db.select().from(areas).where(eq(areas.id, id)).get();
  if (!a) throw notFound("area_not_found");
  db.update(areas).set({ state: "deleting" }).where(eq(areas.id, id)).run();
  const docs = db.select().from(documents).where(eq(documents.areaId, id)).all();
  for (const d of docs) removeStored(d.storageKey);
  db.transaction((tx) => {
    // explicit chunk deletion fires the FTS delete trigger for each row
    tx.run(sql`DELETE FROM chunks WHERE document_id IN (SELECT id FROM documents WHERE area_id = ${id})`);
    tx.delete(areas).where(eq(areas.id, id)).run();
  });
  return { deleted: true, documents: docs.length };
}

/** Resume deletions that were interrupted. */
export function resumePendingDeletions() {
  const pending = getDb().select({ id: areas.id }).from(areas).where(eq(areas.state, "deleting")).all();
  for (const p of pending) deleteArea(p.id);
}
