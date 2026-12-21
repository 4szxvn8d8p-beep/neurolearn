import { route, readJson } from "@/server/http";
import { NeoChatBody } from "@/server/validation";
import { chatWithNeo } from "@/server/services/neo-chat";

/** Neo's chat (mascot). The last message must come from the learner. */
export const POST = route(async (req) => {
  const body = await readJson(req, NeoChatBody);
  return Response.json(await chatWithNeo(body));
});
