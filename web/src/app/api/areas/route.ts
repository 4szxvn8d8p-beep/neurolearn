import { route, readJson } from "@/server/http";
import { AreaCreate } from "@/server/validation";
import { createArea, listAreas } from "@/server/services/areas";

export const GET = route(async () => Response.json({ areas: listAreas() }));

export const POST = route(async (req) => {
  const input = await readJson(req, AreaCreate);
  const area = createArea(input);
  return Response.json({ id: area.id, area }, { status: 201 });
});
