import { config } from "../config";
import { getAiChoice } from "../services/ai-settings";
import { BrowserProvider } from "./browser";
import { FakeProvider } from "./fake";
import { OllamaProvider } from "./ollama";
import type { AIProvider } from "./types";

const g = globalThis as unknown as { __neurolearnAi?: { key: string; p: AIProvider } };

export function getProvider(): AIProvider {
  const cfg = config();
  const useFake = cfg.ai.provider === "fake" && cfg.mode === "test";
  const choice = useFake ? "fake" : getAiChoice();
  const key = choice === "fake" ? "fake" : choice === "browser" ? `browser|${cfg.ai.timeoutMs}` : `ollama|${cfg.ai.baseUrl}|${cfg.ai.model}|${cfg.ai.timeoutMs}`;
  if (g.__neurolearnAi?.key === key) return g.__neurolearnAi.p;
  const p =
    choice === "fake"
      ? new FakeProvider()
      : choice === "browser"
        ? new BrowserProvider(cfg.ai.timeoutMs)
        : new OllamaProvider(cfg.ai.baseUrl, cfg.ai.model, cfg.ai.timeoutMs);
  g.__neurolearnAi = { key, p };
  return p;
}

export * from "./types";
