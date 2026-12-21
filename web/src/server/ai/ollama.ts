import { AIError, type AIProvider, type ChatMessage, type ModelStatus } from "./types";
import { isLoopbackUrl } from "../config";

/**
 * Local Ollama adapter. Checks the configured model via GET /api/tags and sends
 * POST /api/chat with stream=false and a JSON schema in `format`.
 * Only loopback endpoints are accepted: there is no cloud fallback.
 */
export class OllamaProvider implements AIProvider {
  readonly kind = "ollama" as const;
  private cache: { at: number; status: ModelStatus } | null = null;

  constructor(
    private baseUrl: string,
    readonly model: string,
    private timeoutMs: number,
    private fetchImpl: typeof fetch = fetch,
  ) {}

  private base(): string {
    if (!isLoopbackUrl(this.baseUrl)) throw new AIError("config_error");
    return this.baseUrl.replace(/\/$/, "");
  }

  async status(): Promise<ModelStatus> {
    if (this.cache && Date.now() - this.cache.at < 10_000) return this.cache.status;
    const s = await this.fetchStatus();
    this.cache = { at: Date.now(), status: s };
    return s;
  }

  private async fetchStatus(): Promise<ModelStatus> {
    const out = (state: ModelStatus["state"]): ModelStatus => ({ state, provider: "ollama", model: this.model, label: `Ollama · ${this.model}` });
    let base: string;
    try {
      base = this.base();
    } catch {
      return out("config_error");
    }
    try {
      const res = await this.fetchImpl(`${base}/api/tags`, { signal: AbortSignal.timeout(2500) });
      if (!res.ok) return out("offline");
      const data = (await res.json()) as { models?: Array<{ name?: string; model?: string }> };
      const names = (data.models ?? []).flatMap((m) => [m.name, m.model]).filter(Boolean) as string[];
      const wanted = this.model.includes(":") ? this.model : `${this.model}:latest`;
      return out(names.includes(this.model) || names.includes(wanted) ? "online" : "missing_model");
    } catch {
      return out("offline");
    }
  }

  async chat(req: { messages: ChatMessage[]; jsonSchema: object; timeoutMs?: number }): Promise<string> {
    const st = await this.status();
    if (st.state === "config_error") throw new AIError("config_error");
    if (st.state === "offline") throw new AIError("offline");
    if (st.state === "missing_model") throw new AIError("missing_model");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), req.timeoutMs ?? this.timeoutMs);
    try {
      const res = await this.fetchImpl(`${this.base()}/api/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          model: this.model,
          messages: req.messages,
          stream: false,
          format: req.jsonSchema,
          think: false,
          options: { temperature: 0 },
        }),
      });
      if (res.status === 404) throw new AIError("missing_model");
      if (!res.ok) throw new AIError("http_error");
      const data = (await res.json()) as { message?: { content?: string } };
      return data.message?.content ?? "";
    } catch (e) {
      if (e instanceof AIError) throw e;
      if (ctrl.signal.aborted) throw new AIError("timeout");
      this.cache = null;
      throw new AIError("offline");
    } finally {
      clearTimeout(timer);
    }
  }
}
