import { and, desc, eq, gte, sql } from "drizzle-orm";
import { getDb } from "../db/client";
import { areas, decisions, documents, sessions, topics } from "../db/schema";
import { now } from "../clock";
import { listAreas } from "./areas";
import { listReviews } from "./reviews";
import { openSession, sessionHistory } from "./sessions";
import { getProfileView } from "./profile";

/**
 * Next step from the newest result of every topic: stay with the last topic while it
 * has open mistakes; once it went well, return to the topic whose mistakes have waited
 * longest. Rows are sorted newest first.
 */
export function recommend<T extends { topicId: string; action: string }>(rows: T[]): T | null {
  const seen = new Set<string>();
  const newest = rows.filter((r) => !seen.has(r.topicId) && seen.add(r.topicId));
  if (!newest.length) return null;
  if (newest[0].action !== "transfer") return newest[0];
  return newest.findLast((r) => r.action !== "transfer") ?? newest[0];
}

/**
 * "Heute": combines real data only. A new learner sees empty states, never
 * invented results. Exactly one primary action is derived here.
 */
export function dashboard() {
  const db = getDb();
  const t = now();
  const profileView = getProfileView();
  const areaList = listAreas();
  const reviewList = listReviews();
  const due = reviewList.filter((r) => r.due);
  const upcoming = reviewList.filter((r) => !r.due).slice(0, 5);
  const open = openSession();
  const openTopic = open ? db.select({ title: topics.title, areaId: topics.areaId }).from(topics).where(eq(topics.id, open.topicId)).get() : null;
  const startable = db
    .select({ id: topics.id, title: topics.title, areaId: topics.areaId, areaTitle: areas.title })
    .from(topics)
    .innerJoin(areas, eq(areas.id, topics.areaId))
    .where(and(eq(topics.status, "confirmed"), eq(areas.state, "active"), sql`not exists (select 1 from sessions s where s.topic_id = ${topics.id})`))
    .get();
  const firstAreaWithoutDocs = areaList.find((a) => a.documentCount === 0);
  const areaWithDocsNoTopic = areaList.find((a) => a.documentCount > 0 && a.confirmedTopicCount === 0);

  type Primary =
    | { type: "review"; reviewId: string; topicId: string; topicTitle: string; areaId: string; areaTitle: string }
    | { type: "continue"; sessionId: string; topicTitle: string; areaId: string }
    | { type: "start_topic"; topicId: string; topicTitle: string; areaId: string; areaTitle: string }
    | { type: "next_step"; topicId: string; topicTitle: string; previousId: string; action: string; reason: string; variant: string; format: string | null; cards: boolean }
    | { type: "confirm_topic"; areaId: string; areaTitle: string }
    | { type: "add_material"; areaId: string; areaTitle: string }
    | { type: "create_area" };
  const latest = db
    .select({ action: decisions.action, reason: decisions.reason, correct: decisions.correct, total: decisions.total, scaleDenominator: topics.scaleDenominator, sessionId: decisions.sessionId, topicId: sessions.topicId, topicTitle: topics.title, areaId: topics.areaId, suggestedFormat: decisions.suggestedFormat, finishedAt: sessions.finishedAt })
    .from(decisions)
    .innerJoin(sessions, eq(sessions.id, decisions.sessionId))
    .innerJoin(topics, eq(topics.id, sessions.topicId))
    .innerJoin(areas, eq(areas.id, topics.areaId))
    .where(eq(areas.state, "active"))
    .orderBy(desc(decisions.createdAt))
    .limit(200)
    .all();
  const lastDecision = recommend(latest);
  const draftArea = areaList.find((a) => a.documentCount > 0 && a.topicCount > a.confirmedTopicCount);
  let primary: Primary = { type: "create_area" };
  if (due[0]) primary = { type: "review", reviewId: due[0].id, topicId: due[0].topicId, topicTitle: due[0].topicTitle, areaId: due[0].areaId, areaTitle: due[0].areaTitle };
  else if (open && openTopic) primary = { type: "continue", sessionId: open.id, topicTitle: openTopic.title, areaId: openTopic.areaId };
  else if (startable) primary = { type: "start_topic", topicId: startable.id, topicTitle: startable.title, areaId: startable.areaId, areaTitle: startable.areaTitle };
  else if (lastDecision)
    primary = {
      type: "next_step",
      topicId: lastDecision.topicId,
      topicTitle: lastDecision.topicTitle,
      previousId: lastDecision.sessionId,
      action: lastDecision.action,
      reason: lastDecision.reason,
      cards: !lastDecision.scaleDenominator,
      variant: lastDecision.action,
      format: lastDecision.suggestedFormat,
    };
  else if (areaWithDocsNoTopic) primary = { type: "confirm_topic", areaId: areaWithDocsNoTopic.id, areaTitle: areaWithDocsNoTopic.title };
  else if (draftArea) primary = { type: "confirm_topic", areaId: draftArea.id, areaTitle: draftArea.title };
  else if (firstAreaWithoutDocs) primary = { type: "add_material", areaId: firstAreaWithoutDocs.id, areaTitle: firstAreaWithoutDocs.title };

  const exams = db
    .select({ id: areas.id, title: areas.title, examAt: areas.examAt })
    .from(areas)
    .where(and(eq(areas.state, "active"), gte(areas.examAt, t - 24 * 3600 * 1000)))
    .orderBy(areas.examAt)
    .limit(4)
    .all();
  const recentDocs = db
    .select({ id: documents.id, name: documents.originalName, state: documents.state, errorCode: documents.errorCode, areaId: areas.id, areaTitle: areas.title, createdAt: documents.createdAt, pageCount: documents.pageCount })
    .from(documents)
    .innerJoin(areas, eq(areas.id, documents.areaId))
    .where(eq(areas.state, "active"))
    .orderBy(desc(documents.createdAt))
    .limit(5)
    .all();


  return {
    now: new Date(t).toISOString(),
    onboarding: profileView.profile.onboarding,
    /** null = not chosen yet: the first screen asks for it, also for existing profiles */
    ageGroup: profileView.profile.ageGroup,
    hasProfileRun: profileView.runCount > 0,
    activeRunId: profileView.activeRunId,
    startFormat: profileView.effectiveStartFormat,
    tourSeen: profileView.tourSeen,
    primary,
    dueReviews: due,
    upcomingReviews: upcoming,
    areas: areaList.slice(0, 6),
    exams: exams.map((e) => ({ ...e, examAt: new Date(e.examAt!).toISOString() })),
    recentDocuments: recentDocs,
    openImports: recentDocs.filter((d) => d.state !== "ready"),
    recentResults: sessionHistory(5),
    recommendation: lastDecision ? { ...lastDecision, cards: !lastDecision.scaleDenominator } : null,
  };
}
