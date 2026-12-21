import { and, asc, eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { areas, reviews, sessions, topics } from "../db/schema";
import { AppError, notFound } from "../errors";
import { now } from "../clock";

/** GET /reviews: all active review dates with their topic and area. Times are UTC. */
export function listReviews(opts: { areaId?: string } = {}) {
  const db = getDb();
  const t = now();
  const rows = db
    .select({
      id: reviews.id,
      topicId: reviews.topicId,
      topicTitle: topics.title,
      areaId: areas.id,
      areaTitle: areas.title,
      isExample: areas.isExample,
      stage: reviews.stage,
      dueAt: reviews.dueAt,
      overrideAt: reviews.overrideAt,
      originSessionId: reviews.originSessionId,
      originFormat: sessions.format,
    })
    .from(reviews)
    .innerJoin(topics, eq(topics.id, reviews.topicId))
    .innerJoin(areas, eq(areas.id, topics.areaId))
    .innerJoin(sessions, eq(sessions.id, reviews.originSessionId))
    .where(opts.areaId ? and(eq(areas.state, "active"), eq(areas.id, opts.areaId)) : eq(areas.state, "active"))
    .orderBy(asc(reviews.dueAt))
    .all();
  return rows
    .map((r) => {
      const effective = r.overrideAt ?? r.dueAt;
      return {
        ...r,
        dueAt: new Date(r.dueAt).toISOString(),
        overrideAt: r.overrideAt ? new Date(r.overrideAt).toISOString() : null,
        effectiveDueAt: new Date(effective).toISOString(),
        due: effective <= t,
      };
    })
    .sort((a, b) => a.effectiveDueAt.localeCompare(b.effectiveDueAt));
}

/**
 * PATCH /reviews/{id}: manual change of the date. It is kept until the next
 * completed round of that topic recalculates the schedule.
 */
export function moveReview(id: string, dueAtIso: string) {
  const db = getDb();
  const r = db.select().from(reviews).where(eq(reviews.id, id)).get();
  if (!r) throw notFound("review_not_found");
  const ms = Date.parse(dueAtIso);
  if (!Number.isFinite(ms)) throw new AppError("date_invalid", 400, false, { dueAt: "error.date_invalid" });
  const t = now();
  if (ms < t - 60_000) throw new AppError("date_in_past", 400, false, { dueAt: "error.date_in_past" });
  if (ms > t + 365 * 24 * 3600 * 1000) throw new AppError("date_too_far", 400, false, { dueAt: "error.date_too_far" });
  db.update(reviews).set({ overrideAt: ms, updatedAt: t }).where(eq(reviews.id, id)).run();
  return listReviews().find((x) => x.id === id)!;
}
