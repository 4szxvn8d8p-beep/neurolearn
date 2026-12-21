import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useTempData } from "../helpers/env";
import { BrowserProvider, browserStatus, completeJob, pollBridge, resetBridge } from "@/server/ai/browser";
import { generateStructured } from "@/server/ai/structured";
import { AIError } from "@/server/ai/types";
import { getAiChoice, setAiChoice } from "@/server/services/ai-settings";

let env: ReturnType<typeof useTempData>;
beforeEach(() => {
  env = useTempData();
  resetBridge();
});
afterEach(() => {
  vi.useRealTimers();
  resetBridge();
  env.cleanup();
});

describe("browser model bridge", () => {
  it("reports the state of the hosting tab and forgets a silent tab", async () => {
    expect(browserStatus().state).toBe("offline");
    await pollBridge({ state: "needs_download", progress: 0 }, 0);
    expect(browserStatus().state).toBe("needs_download");
    await pollBridge({ state: "loading", progress: 0.4 }, 0);
    expect(browserStatus()).toMatchObject({ state: "loading", progress: 0.4, provider: "browser" });
    await pollBridge({ state: "ready", progress: 1 }, 0);
    expect(browserStatus().state).toBe("online");
    expect(browserStatus(Date.now() + 60_000).state).toBe("offline");
  });

  it("refuses chat while the model is not ready", async () => {
    await pollBridge({ state: "loading", progress: 0.1 }, 0);
    await expect(new BrowserProvider(30_000).chat({ messages: [], jsonSchema: {} })).rejects.toBeInstanceOf(AIError);
  });

  it("hands a job to the tab once and returns its reply to the waiting service", async () => {
    await pollBridge({ state: "ready", progress: 1 }, 0);
    const provider = new BrowserProvider(30_000);
    const waiting = pollBridge({ state: "ready", progress: 1 }, 5_000);
    const reply = provider.chat({ messages: [{ role: "user", content: "hi" }], jsonSchema: { type: "object" } });
    const job = await waiting;
    expect(job?.messages).toEqual([{ role: "user", content: "hi" }]);
    // a second tab does not get the same job
    expect(await pollBridge({ state: "ready", progress: 1 }, 0)).toBeNull();
    expect(completeJob(job!.id, { content: '{"ok":true}' })).toBe(true);
    await expect(reply).resolves.toBe('{"ok":true}');
    // unknown or finished jobs are ignored
    expect(completeJob(job!.id, { content: "again" })).toBe(false);
  });

  it("validates the browser reply like any other model reply (one correction attempt)", async () => {
    await pollBridge({ state: "ready", progress: 1 }, 0);
    const out = generateStructured(new BrowserProvider(30_000), [{ role: "user", content: "x" }], z.object({ answer: z.string() }));
    const first = await pollBridge({ state: "ready", progress: 1 }, 5_000);
    completeJob(first!.id, { content: "not json" });
    const second = await pollBridge({ state: "ready", progress: 1 }, 5_000);
    expect(second!.messages.at(-1)?.content).toMatch(/did not match/);
    completeJob(second!.id, { content: '{"answer":"Seite 2"}' });
    await expect(out).resolves.toEqual({ answer: "Seite 2" });
  });

  it("times out when the tab never answers", async () => {
    await pollBridge({ state: "ready", progress: 1 }, 0);
    vi.useFakeTimers();
    const reply = new BrowserProvider(1_000).chat({ messages: [], jsonSchema: {} });
    const check = expect(reply).rejects.toMatchObject({ code: "timeout" });
    await vi.advanceTimersByTimeAsync(91_000);
    await check;
  });
});

describe("model choice", () => {
  it("defaults to the browser model and keeps the learner's choice", () => {
    expect(getAiChoice()).toBe("browser");
    setAiChoice("ollama");
    expect(getAiChoice()).toBe("ollama");
    env.restart();
    expect(getAiChoice()).toBe("ollama");
  });
});
