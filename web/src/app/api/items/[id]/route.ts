import { route, readJson } from "@/server/http";
import { ItemPatch } from "@/server/validation";
import { setItemStatus } from "@/server/services/topics";

type P = { id: string };

export const PATCH = route<P>(async (req, { id }) => {
  const { status } = await readJson(req, ItemPatch);
  return Response.json({ item: setItemStatus(id, status) });
});
