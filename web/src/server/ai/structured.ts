import { z, type ZodType } from "zod";
import { AIError, type AIProvider, type ChatMessage } from "./types";

/**
 * Sends a chat with a JSON schema and validates the reply with Zod.
 * An invalid result gets exactly one correction attempt (spec page 9).
 */
export async function generateStructured<T>(provider: AIProvider, messages: ChatMessage[], schema: ZodType<T>): Promise<T> {
  const jsonSchema = z.toJSONSchema(schema);
  let convo = messages;
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await provider.chat({ messages: convo, jsonSchema });
    const parsed = tryParse(raw, schema);
    if (parsed.ok) return parsed.value;
    convo = [
      ...messages,
      { role: "assistant", content: raw.slice(0, 4000) },
      { role: "user", content: "The previous reply did not match the required JSON schema. Reply again with JSON that matches the schema exactly." },
    ];
  }
  throw new AIError("invalid_output");
}

function tryParse<T>(raw: string, schema: ZodType<T>): { ok: true; value: T } | { ok: false } {
  try {
    const json = JSON.parse(raw);
    const r = schema.safeParse(json);
    return r.success ? { ok: true, value: r.data } : { ok: false };
  } catch {
    return { ok: false };
  }
}
