export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ModelState = "online" | "offline" | "missing_model" | "config_error" | "needs_download" | "loading" | "unsupported";

export type ProviderKind = "browser" | "ollama" | "fake";

/** `progress` (0–1) is only set while the browser model loads. */
export type ModelStatus = { state: ModelState; provider: ProviderKind; model: string; label: string; progress?: number };

export class AIError extends Error {
  constructor(public code: "offline" | "missing_model" | "timeout" | "invalid_output" | "config_error" | "http_error") {
    super(code);
  }
}

/**
 * The only way the app talks to a language model. Implementations return
 * unknown data; callers must validate it with Zod before use.
 */
export interface AIProvider {
  readonly kind: ProviderKind;
  readonly model: string;
  status(): Promise<ModelStatus>;
  chat(req: { messages: ChatMessage[]; jsonSchema: object; timeoutMs?: number }): Promise<string>;
}
