import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { useTempData } from "../helpers/env";
import { confirmedScaleTopic, areaWithFixture, rightAnswer } from "../helpers/flow";
import { deleteArea, getArea, listAreas } from "@/server/services/areas";
import { createSession, submitAttempt } from "@/server/services/sessions";
import { listReviews } from "@/server/services/reviews";
import { retrieveContext } from "@/server/search/retrieve";
import { getDb } from "@/server/db/client";
import { resetAllData, resetPreview } from "@/server/services/profile";

let env: ReturnType<typeof useTempData>;
beforeEach(() => (env = useTempData()));
afterEach(() => env.cleanup());

const count = (sql: string) => (getDb().$client.prepare(sql).get() as { n: number }).n;

describe("deletion (T10)", () => {
  it("deleting area A leaves no file, passage or review of A; B is unchanged", async () => {
    const A = await confirmedScaleTopic();
    const view = createSession(A.topic.id, { kind: "now" });
    for (const q of view.questions) submitAttempt({ requestId: q.id, questionId: q.id, answer: rightAnswer(q.id), elapsedMs: 1 });
    const B = await areaWithFixture([1, 2], "Bereich B");
    const before = retrieveContext({ areaId: B.area.id, question: "Massstab" });
    expect(listReviews()).toHaveLength(1);
    const ftsBefore = count("select count(*) n from chunks_fts where chunks_fts match '\"massstab\"'");

    deleteArea(A.area.id);

    expect(() => getArea(A.area.id)).toThrow();
    expect(listAreas().map((a) => a.title)).toEqual(["Bereich B"]);
    expect(listReviews()).toHaveLength(0);
    expect(retrieveContext({ areaId: A.area.id, question: "Massstab" })).toEqual([]);
    expect(count(`select count(*) n from chunks where document_id = '${A.document.id}'`)).toBe(0);
    expect(count("select count(*) n from sessions")).toBe(0);
    expect(count("select count(*) n from chunks_fts where chunks_fts match '\"massstab\"'")).toBeLessThan(ftsBefore);
    expect(fs.readdirSync(path.join(env.dir, "uploads"))).toHaveLength(1);
    expect(retrieveContext({ areaId: B.area.id, question: "Massstab" })).toEqual(before);
  });

  it("reset removes everything after confirmation and shows the counts first", async () => {
    await areaWithFixture([1]);
    expect(resetPreview()).toMatchObject({ areas: 1, documents: 1 });
    resetAllData();
    env.restart();
    expect(resetPreview()).toEqual({ areas: 0, documents: 0, runs: 0 });
    expect(fs.readdirSync(path.join(env.dir, "uploads"))).toHaveLength(0);
    expect(count("select count(*) n from chunks_fts where chunks_fts match '\"massstab\"'")).toBe(0);
  });
});
