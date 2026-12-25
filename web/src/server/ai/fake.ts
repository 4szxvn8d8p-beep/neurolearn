import { AIError, type AIProvider, type ChatMessage, type ModelStatus } from "./types";

export type FakeResponder = (messages: ChatMessage[]) => string | Promise<string>;

let responder: FakeResponder | null = null;
let fakeState: ModelStatus["state"] = "online";
export const fakeCalls: ChatMessage[][] = [];

export function setFakeResponder(fn: FakeResponder | null) {
  responder = fn;
}
export function setFakeState(s: ModelStatus["state"]) {
  fakeState = s;
}

export class FakeProvider implements AIProvider {
  readonly kind = "fake" as const;
  readonly model = "testmodell";
  async status(): Promise<ModelStatus> {
    return { state: fakeState, provider: "fake", model: this.model, label: "Testmodell (Ersatz, nur Tests)" };
  }
  async chat(req: { messages: ChatMessage[] }): Promise<string> {
    if (fakeState === "offline") throw new AIError("offline");
    if (fakeState === "missing_model") throw new AIError("missing_model");
    fakeCalls.push(req.messages);
    if (!responder) throw new AIError("offline");
    return responder(req.messages);
  }
}
