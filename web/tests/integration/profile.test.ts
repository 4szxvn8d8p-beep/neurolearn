import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useTempData } from "../helpers/env";
import { finishRun, getProfileView, resetAllData, setTourSeen, recordTrial, runState, startOrResumeRun, updateProfile, chooseStartFormat, latestStartFormat } from "@/server/services/profile";
import { observations } from "@/server/services/progress";
import { correctAnswer, NETWORKS, type NetworkId } from "@/domain/learning";
import { getDb } from "@/server/db/client";
import { profileRuns, profileTrials } from "@/server/db/schema";

let env: ReturnType<typeof useTempData>;
beforeEach(() => (env = useTempData()));
afterEach(() => env.cleanup());

/** Answers the current step; `hits` = how many learn answers per format are correct. */
function answerStep(runId: string, hits: Record<string, number>) {
  const st = runState(runId);
  if (st.step.type !== "learn" && st.step.type !== "recall") return st;
  const format = st.step.format;
  st.questions.forEach((q, i) => {
    const right = correctAnswer(NETWORKS[q.network as NetworkId], q.item);
    const ok = q.phase === "recall" ? true : i < hits[format];
    recordTrial({ runId, network: q.network, item: q.item, phase: q.phase, choice: ok ? right : q.options.find((o) => o !== right)!, elapsedMs: 9000, confidence: 3 });
  });
  return runState(runId);
}

/** Answers all recall questions of a run in the pause/recall step. */
function answerRecall(runId: string, correct = true) {
  const st = runState(runId);
  for (const f of st.run.order) {
    const net = st.run.assignment[f as "text"];
    for (const item of ["start", "end"] as const) {
      const right = correctAnswer(NETWORKS[net], item);
      recordTrial({ runId, network: net, item, phase: "recall", choice: correct ? right : right === "gate" ? "lake" : "gate", elapsedMs: 5000 });
    }
  }
}

describe("profile trials (Auftrag 04, T01)", () => {
  it("stores trials, survives a language change and restart with the same assignment", () => {
    const s = startOrResumeRun();
    const runId = s.run.id;
    expect(s.questions).toHaveLength(4);
    expect(s.progress.total).toBe(18);
    answerStep(runId, { text: 4, diagram: 4, practice: 4 });
    updateProfile({ locale: "fr" });
    env.restart();
    const resumed = startOrResumeRun();
    expect(resumed.run.id).toBe(runId);
    expect(resumed.run.assignment).toEqual(s.run.assignment);
    expect(resumed.progress.answered).toBe(4);
    expect(getProfileView().profile.locale).toBe("fr");
  });

  it("full run: pause, recall counted separately, start suggestion with case numbers and summary", () => {
    const runId = startOrResumeRun().run.id;
    const hits = { text: 2, diagram: 4, practice: 1 };
    for (let i = 0; i < 3; i++) answerStep(runId, hits);
    expect(runState(runId).step.type).toBe("pause");
    const st = runState(runId);
    // the pause step already carries the recall questions, but never the material itself
    expect(st.network).toBeNull();
    expect(st.questions.map((q) => [q.phase, q.item])).toEqual([
      ["recall", "start"],
      ["recall", "end"],
    ]);
    answerRecall(runId);
    expect(runState(runId).step.type).toBe("survey");
    updateProfile({ preferredFormat: "text", motivation: 4 });
    const view = finishRun(runId);
    expect(view.startFormat).toBe("diagram");
    expect(view.suggestion?.tallies.find((t) => t.format === "diagram")).toEqual({ format: "diagram", correct: 4, total: 4 });
    expect(view.suggestion?.recall.every((r) => r.total === 2)).toBe(true);
    expect(view.summary?.spread).toBe("clear");
    expect(view.summary?.calibration.rated).toBe(12);
    expect(view.explanation?.map((x) => x.key)).toContain("decisionMostHits");
    expect(view.explanation?.at(-1)?.key).toBe("outlook");
    // profile trials never become review observations
    expect(observations()).toEqual([]);
  });

  it("on a tie the own choice decides; free choice overrides", () => {
    const runId = startOrResumeRun().run.id;
    for (let i = 0; i < 3; i++) answerStep(runId, { text: 3, diagram: 3, practice: 1 });
    answerRecall(runId, false);
    updateProfile({ preferredFormat: "diagram" });
    const v = finishRun(runId);
    expect(v.startFormat).toBe("diagram");
    expect(v.startBasis).toBe("tie_preference");
    expect(v.summary?.spread).toBe("none");
    chooseStartFormat("practice");
    expect(latestStartFormat()).toBe("practice");
  });

  it("rejects a second different answer for the same item", () => {
    const st = startOrResumeRun();
    const q = st.questions[0];
    recordTrial({ runId: st.run.id, network: q.network, item: q.item, phase: q.phase, choice: q.options[0], elapsedMs: 100 });
    expect(() => recordTrial({ runId: st.run.id, network: q.network, item: q.item, phase: q.phase, choice: q.options[1], elapsedMs: 100 })).toThrow();
  });

  it("rejects a recall item in the learn phase", () => {
    const st = startOrResumeRun();
    const q = st.questions[0];
    expect(() => recordTrial({ runId: st.run.id, network: q.network, item: "start", phase: "learn", choice: q.options[0], elapsedMs: 100 })).toThrow();
  });
});

describe("test with audio and video (owner decision 2026-12-25)", () => {
  it("runs all five formats and can suggest a sound format", () => {
    const s = startOrResumeRun("sound");
    expect(s.run.order).toHaveLength(5);
    expect(s.progress.total).toBe(30);
    const hits = { text: 2, diagram: 1, audio: 4, video: 2, practice: 1 };
    for (let i = 0; i < 5; i++) answerStep(s.run.id, hits);
    expect(runState(s.run.id).step.type).toBe("pause");
    answerRecall(s.run.id);
    const v = finishRun(s.run.id);
    expect(v.startFormat).toBe("audio");
    expect(v.summary?.formats.map((f) => f.format)).toEqual(["text", "diagram", "audio", "video", "practice"]);
    expect(v.explanation?.map((x) => x.key)).toContain("why.audio");
    expect(latestStartFormat()).toBe("audio");
  });

  it("the choice with or without sound is open until the first answer, then fixed", () => {
    const first = startOrResumeRun();
    expect(startOrResumeRun("sound").run.order).toHaveLength(5);
    const silent = startOrResumeRun("silent");
    expect(silent.run.id).toBe(first.run.id);
    expect(silent.run.order).toHaveLength(3);
    const q = silent.questions[0];
    recordTrial({ runId: silent.run.id, network: q.network, item: q.item, phase: q.phase, choice: q.options[0], elapsedMs: 100 });
    expect(startOrResumeRun("sound").run.order).toEqual(silent.run.order);
  });

  it("a finished test without sound compares only its three formats", () => {
    const runId = startOrResumeRun("silent").run.id;
    for (let i = 0; i < 3; i++) answerStep(runId, { text: 4, diagram: 1, practice: 1 });
    answerRecall(runId);
    const v = finishRun(runId);
    expect(v.suggestion?.tallies.map((t) => t.format)).toEqual(["text", "diagram", "practice"]);
    expect(v.startFormat).toBe("text");
  });

  it("the tour is offered until it was seen, and again after a reset", () => {
    expect(getProfileView().tourSeen).toBe(false);
    setTourSeen(true);
    env.restart();
    expect(getProfileView().tourSeen).toBe(true);
    resetAllData();
    expect(getProfileView().tourSeen).toBe(false);
  });
});

describe("runs from the first test version", () => {
  const legacy = (status: "active" | "done") => {
    const db = getDb();
    db.insert(profileRuns)
      .values({ id: "00000000-0000-4000-8000-000000000001", runIndex: 0, order: ["text", "diagram", "practice"], assignment: { text: "n1", diagram: "n2", practice: "n3" }, status, startedAt: 1, finishedAt: status === "done" ? 2 : null })
      .run();
    const rows = [
      ["n1", "text", "before_end", "learn", true],
      ["n1", "text", "branch_target", "learn", false],
      ["n2", "diagram", "before_end", "learn", true],
      ["n2", "diagram", "branch_target", "learn", true],
      ["n3", "practice", "before_end", "learn", false],
      ["n3", "practice", "branch_target", "learn", false],
    ] as const;
    rows.forEach(([network, format, item, phase, correct], i) =>
      db.insert(profileTrials).values({ runId: "00000000-0000-4000-8000-000000000001", network, format, position: i, item, phase, choice: "x", correct, elapsedMs: 1000, createdAt: 1 }).run(),
    );
  };

  it("a finished old run keeps its suggestion with 2 questions per format", () => {
    legacy("done");
    const v = getProfileView();
    expect(v.suggestion?.basis).toBe("most_hits");
    expect(v.suggestion?.format).toBe("diagram");
  });

  it("an unfinished old run is closed and a new run starts", () => {
    legacy("active");
    const st = startOrResumeRun();
    expect(st.run.id).not.toBe("00000000-0000-4000-8000-000000000001");
    expect(Object.values(st.run.assignment).every((n) => n.startsWith("m"))).toBe(true);
    expect(getDb().select().from(profileRuns).all().find((r) => r.id === "00000000-0000-4000-8000-000000000001")?.status).toBe("abandoned");
  });
});

describe("age bands adapt the profile test (owner decision 2026-12-21)", () => {
  it("junior: 3 direct questions with 3 options, no 'odd one out', result counted out of 3", () => {
    updateProfile({ ageGroup: "junior" });
    const s = startOrResumeRun();
    expect(s.run.ageGroup).toBe("junior");
    expect(s.plan.learnSeconds).toBe(75);
    expect(s.questions.map((q) => q.item)).toEqual(["second", "after_second", "branch_target"]);
    expect(s.questions.every((q) => q.options.length === 3)).toBe(true);
    expect(s.progress.total).toBe(15);
    const runId = s.run.id;
    const step = runState(runId).step;
    if (step.type !== "learn") throw new Error("expected learn step");
    const network = step.network;
    expect(() => recordTrial({ runId, network, item: "odd_one", phase: "learn", choice: NETWORKS[network].distractors[0], elapsedMs: 1000 })).toThrow("item_phase_mismatch");

    // a later change of the band does not change the running test
    updateProfile({ ageGroup: "senior" });
    expect(startOrResumeRun().run.ageGroup).toBe("junior");

    for (let i = 0; i < 3; i++) answerStep(runId, { text: 3, diagram: 1, practice: 2 });
    expect(runState(runId).step.type).toBe("pause");
    answerRecall(runId);
    const view = finishRun(runId);
    expect(view.startFormat).toBe("text");
    expect(view.summary?.formats.every((f) => f.direct.total === 3)).toBe(true);
    expect(view.lastRun?.ageGroup).toBe("junior");
    expect(view.profile.ageGroup).toBe("senior");
  });

  it("senior: same questions as the standard test, less reading time, longer break", () => {
    updateProfile({ ageGroup: "senior" });
    const s = startOrResumeRun();
    expect(s.questions).toHaveLength(4);
    expect(s.questions.every((q) => q.options.length === 4)).toBe(true);
    expect(s.plan.learnSeconds).toBeLessThan(60);
    expect(s.plan.pauseSeconds).toBeGreaterThan(30);
  });

  it("runs without a band use the standard settings", () => {
    const s = startOrResumeRun();
    expect(s.run.ageGroup).toBe("middle");
    expect(getProfileView().profile.ageGroup).toBeNull();
  });
});
