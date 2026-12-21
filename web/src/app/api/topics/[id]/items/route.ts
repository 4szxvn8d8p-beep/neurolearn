import { z } from "zod";
import { route, readJson } from "@/server/http";
import { draftItems, listItems } from "@/server/services/topics";

type P = { id: string };

export const GET = route<P>(async (_req, { id }) => Response.json({ items: listItems(id) }));

export const POST = route<P>(async (req, { id }) => {
  const { locale } = await readJson(req, z.object({ locale: z.enum(["de", "en", "fr"]).default("de") }));
  const result = await draftItems(id, locale);
  return Response.json({ ...result, items: listItems(id) });
});
