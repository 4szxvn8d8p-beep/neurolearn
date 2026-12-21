import { route, readJson } from "@/server/http";
import { TopicPatch } from "@/server/validation";
import { deleteTopic, updateTopic } from "@/server/services/topics";

type P = { id: string };

/** Confirms goal and source list, or renames. */
export const PATCH = route<P>(async (req, { id }) => {
  const input = await readJson(req, TopicPatch);
  return Response.json({ topic: updateTopic(id, input) });
});

export const DELETE = route<P>(async (_req, { id }) => Response.json(deleteTopic(id)));
