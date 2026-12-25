import { route, readJson } from "@/server/http";
import { approveDrafts, draftClozeItems, draftItems, listItems } from "@/server/services/topics";
import { ItemDraftRequest, ItemsApprove } from "@/server/validation";

type P = { id: string };

export const GET = route<P>(async (_req, { id }) => Response.json({ items: listItems(id) }));

export const POST = route<P>(async (req, { id }) => {
  const { locale, method } = await readJson(req, ItemDraftRequest);
  const result = method === "cloze" ? draftClozeItems(id) : await draftItems(id, locale);
  return Response.json({ ...result, items: listItems(id) });
});

/** Approves all open drafts of the topic at once. */
export const PATCH = route<P>(async (req, { id }) => {
  await readJson(req, ItemsApprove);
  return Response.json({ approved: approveDrafts(id), items: listItems(id) });
});
