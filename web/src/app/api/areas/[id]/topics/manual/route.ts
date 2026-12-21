import { route, readJson } from "@/server/http";
import { TopicManual } from "@/server/validation";
import { createManualTopic } from "@/server/services/topics";

type P = { id: string };

export const POST = route<P>(async (req, { id }) => {
  const input = await readJson(req, TopicManual);
  return Response.json({ topic: createManualTopic(id, input) }, { status: 201 });
});
