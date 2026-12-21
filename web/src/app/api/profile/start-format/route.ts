import { z } from "zod";
import { route, readJson } from "@/server/http";
import { Format } from "@/server/validation";
import { chooseStartFormat } from "@/server/services/profile";

export const PUT = route(async (req) => {
  const { format } = await readJson(req, z.object({ format: Format.nullable() }));
  return Response.json(chooseStartFormat(format));
});
