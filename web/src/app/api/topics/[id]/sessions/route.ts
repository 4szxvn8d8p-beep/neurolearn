import { route, readJson } from "@/server/http";
import { SessionCreate } from "@/server/validation";
import { createSession } from "@/server/services/sessions";

type P = { id: string };

/** Returns sessionId, format and questions without solutions. */
export const POST = route<P>(async (req, { id }) => {
  const input = await readJson(req, SessionCreate);
  return Response.json(createSession(id, input), { status: 201 });
});
