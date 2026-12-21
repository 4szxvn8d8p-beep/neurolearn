import { route, readJson } from "@/server/http";
import { CoachBody } from "@/server/validation";
import { askCoach } from "@/server/services/coach";

type P = { id: string };

export const POST = route<P>(async (req, { id }) => {
  const input = await readJson(req, CoachBody);
  return Response.json(await askCoach({ ...input, areaId: id }));
});
