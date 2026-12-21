import { route, readJson } from "@/server/http";
import { SessionFormat } from "@/server/validation";
import { switchFormat } from "@/server/services/sessions";

type P = { id: string };

export const POST = route<P>(async (req, { id }) => {
  const { format } = await readJson(req, SessionFormat);
  return Response.json(switchFormat(id, format));
});
