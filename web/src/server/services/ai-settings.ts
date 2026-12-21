import { eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { settings } from "../db/schema";
import { config } from "../config";

export type AiChoice = "browser" | "ollama";

const KEY = "ai_provider";

/** The model the learner chose in the settings; without a choice the configured default. */
export function getAiChoice(): AiChoice {
  const v = getDb().select().from(settings).where(eq(settings.key, KEY)).get()?.value;
  if (v === "browser" || v === "ollama") return v;
  return config().ai.provider === "ollama" ? "ollama" : "browser";
}

export function setAiChoice(choice: AiChoice): AiChoice {
  getDb().insert(settings).values({ key: KEY, value: choice }).onConflictDoUpdate({ target: settings.key, set: { value: choice } }).run();
  return getAiChoice();
}
