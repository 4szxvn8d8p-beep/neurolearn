import { route, readJson } from "@/server/http";
import { BridgeResultBody } from "@/server/validation";
import { completeJob } from "@/server/ai/browser";

/** Raw reply of the browser model; the waiting service validates it with Zod. */
export const POST = route(async (req) => {
  const body = await readJson(req, BridgeResultBody);
  const accepted = completeJob(body.id, "content" in body ? { content: body.content } : { error: body.error });
  return Response.json({ accepted });
});
