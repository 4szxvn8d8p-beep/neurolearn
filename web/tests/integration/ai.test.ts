import { describe, expect, it } from "vitest";
import { z } from "zod";
import { OllamaProvider } from "@/server/ai/ollama";
import { generateStructured } from "@/server/ai/structured";
import { AIError } from "@/server/ai/types";

type Call = { url: string; body?: unknown };

/** Fake fetch for a local Ollama; records every URL to prove no external call happens. */
function fakeFetch(opts: { models?: string[]; replies?: string[]; hang?: boolean; down?: boolean }, calls: Call[]): typeof fetch {
  let i = 0;
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (opts.down) throw new TypeError("fetch failed");
    if (url.endsWith("/api/tags")) return Response.json({ models: (opts.models ?? []).map((name) => ({ name, model: name })) });
    if (opts.hang)
      return new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
    const content = opts.replies?.[Math.min(i++, (opts.replies?.length ?? 1) - 1)] ?? "";
    return Response.json({ message: { role: "assistant", content } });
  }) as typeof fetch;
}

const Schema = z.object({ status: z.enum(["supported", "missing"]), answer: z.string() });
const msgs = [{ role: "user" as const, content: "Frage" }];

async function errCode(p: Promise<unknown>) {
  try {
    await p;
    return "no-error";
  } catch (e) {
    return e instanceof AIError ? e.code : String(e);
  }
}

describe("Ollama adapter (Auftrag 07)", () => {
  it("reports a missing model via /api/tags", async () => {
    const calls: Call[] = [];
    const p = new OllamaProvider("http://127.0.0.1:11434", "qwen3:4b", 1000, fakeFetch({ models: ["llama3.2:3b"] }, calls));
    expect((await p.status()).state).toBe("missing_model");
    expect(await errCode(generateStructured(p, msgs, Schema))).toBe("missing_model");
  });

  it("times out", async () => {
    const calls: Call[] = [];
    const p = new OllamaProvider("http://127.0.0.1:11434", "qwen3:4b", 50, fakeFetch({ models: ["qwen3:4b"], hang: true }, calls));
    expect(await errCode(generateStructured(p, msgs, Schema))).toBe("timeout");
  });

  it("two invalid outputs end with invalid_output after exactly one correction", async () => {
    const calls: Call[] = [];
    const p = new OllamaProvider("http://127.0.0.1:11434", "qwen3:4b", 1000, fakeFetch({ models: ["qwen3:4b"], replies: ["not json", '{"status":"maybe","answer":1}'] }, calls));
    expect(await errCode(generateStructured(p, msgs, Schema))).toBe("invalid_output");
    expect(calls.filter((c) => c.url.endsWith("/api/chat"))).toHaveLength(2);
  });

  it("accepts a valid answer and sends stream=false with a JSON schema", async () => {
    const calls: Call[] = [];
    const p = new OllamaProvider("http://127.0.0.1:11434", "qwen3:4b", 1000, fakeFetch({ models: ["qwen3:4b"], replies: ['{"status":"supported","answer":"1000 m"}'] }, calls));
    expect(await generateStructured(p, msgs, Schema)).toEqual({ status: "supported", answer: "1000 m" });
    const chat = calls.find((c) => c.url.endsWith("/api/chat"))!.body as { stream: boolean; format: { type: string } };
    expect(chat.stream).toBe(false);
    expect(chat.format.type).toBe("object");
  });

  it("offline Ollama gives a clear status, and only loopback URLs are ever called", async () => {
    const calls: Call[] = [];
    const p = new OllamaProvider("http://127.0.0.1:11434", "qwen3:4b", 1000, fakeFetch({ down: true }, calls));
    expect((await p.status()).state).toBe("offline");
    expect(await errCode(generateStructured(p, msgs, Schema))).toBe("offline");
    expect(calls.every((c) => c.url.startsWith("http://127.0.0.1:11434/"))).toBe(true);
  });

  it("refuses non-local endpoints (no cloud fallback)", async () => {
    const calls: Call[] = [];
    const p = new OllamaProvider("https://api.example.com", "qwen3:4b", 1000, fakeFetch({ models: ["qwen3:4b"] }, calls));
    expect((await p.status()).state).toBe("config_error");
    expect(await errCode(generateStructured(p, msgs, Schema))).toBe("config_error");
    expect(calls).toHaveLength(0);
  });
});
