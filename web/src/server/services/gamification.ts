import { and, eq, isNotNull, sql } from "drizzle-orm";
import { getDb } from "../db/client";
import { attempts, documents, helpEvents, profileRuns, questions, sessions, topics } from "../db/schema";
import { now } from "../clock";
import { computeGame, type FinishedUnit } from "@/domain/gamification";

/**
 * Collects the learner's own activity for the game layer. Prepared example
 * sessions are excluded: nobody earns points for fictitious data.
 */
export function gameState(tzOffsetMin = 0) {
  const db = getDb();
  const units: FinishedUnit[] = db
    .select({ finishedAt: sessions.finishedAt, kind: sessions.kind, variant: sessions.variant })
    .from(sessions)
    .where(and(isNotNull(sessions.finishedAt), eq(sessions.prepared, false)))
    .all()
    .map((u) => ({ finishedAt: u.finishedAt!, kind: u.kind, variant: u.variant }));

  const answerRow = db
    .select({
      n: sql<number>`count(*)`,
      withConfidence: sql<number>`sum(case when ${attempts.confidence} is not null then 1 else 0 end)`,
    })
    .from(attempts)
    .innerJoin(questions, eq(questions.id, attempts.questionId))
    .innerJoin(sessions, eq(sessions.id, questions.sessionId))
    .where(eq(sessions.prepared, false))
    .get();

  const helpRow = db
    .select({ n: sql<number>`count(*)` })
    .from(helpEvents)
    .innerJoin(questions, eq(questions.id, helpEvents.questionId))
    .innerJoin(sessions, eq(sessions.id, questions.sessionId))
    .where(eq(sessions.prepared, false))
    .get();

  const profileDone = db.select({ id: profileRuns.id }).from(profileRuns).where(eq(profileRuns.status, "done")).get();
  const readyDocs = db.select({ n: sql<number>`count(*)` }).from(documents).where(eq(documents.state, "ready")).get();
  const confirmed = db.select({ n: sql<number>`count(*)` }).from(topics).where(eq(topics.status, "confirmed")).get();

  return computeGame({
    units,
    answers: Number(answerRow?.n ?? 0),
    answersWithConfidence: Number(answerRow?.withConfidence ?? 0),
    helpUsed: Number(helpRow?.n ?? 0),
    profileTestDone: Boolean(profileDone),
    readyDocuments: Number(readyDocs?.n ?? 0),
    confirmedTopics: Number(confirmed?.n ?? 0),
    now: now(),
    tzOffsetMin,
  });
}
