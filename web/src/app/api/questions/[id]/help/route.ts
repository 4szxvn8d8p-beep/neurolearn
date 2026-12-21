import { route, readJson } from "@/server/http";
import { HelpBody } from "@/server/validation";
import { requestHelp } from "@/server/services/sessions";

type P = { id: string };

export const POST = route<P>(async (req, { id }) => {
  const { kind } = await readJson(req, HelpBody);
  return Response.json(requestHelp(id, kind));
});
