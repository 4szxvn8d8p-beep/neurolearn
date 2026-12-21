import { route, readJson } from "@/server/http";
import { PageSelection } from "@/server/validation";
import { deleteDocument, documentDetail, setSelectedPages } from "@/server/services/documents";

type P = { id: string };

export const GET = route<P>(async (_req, { id }) => Response.json({ document: documentDetail(id) }));

export const PATCH = route<P>(async (req, { id }) => {
  const input = await readJson(req, PageSelection);
  return Response.json({ document: setSelectedPages(id, input.selected) });
});

export const DELETE = route<P>(async (_req, { id }) => Response.json(deleteDocument(id)));
