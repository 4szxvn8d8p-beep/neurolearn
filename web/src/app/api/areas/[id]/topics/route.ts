import { route, readJson } from "@/server/http";
import { TopicProposalRequest } from "@/server/validation";
import { listTopics, proposeTopics } from "@/server/services/topics";

type P = { id: string };

export const GET = route<P>(async (_req, { id }) => Response.json({ topics: listTopics(id) }));

/** Checks documents and selected pages and returns topic drafts with warnings. */
export const POST = route<P>(async (req, { id }) => {
  const input = await readJson(req, TopicProposalRequest);
  return Response.json(await proposeTopics(id, input));
});
