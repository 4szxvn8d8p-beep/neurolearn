import { route, readJson } from "@/server/http";
import { AreaDelete, AreaPatch } from "@/server/validation";
import { areaCounts, deleteArea, getArea, updateArea } from "@/server/services/areas";
import { listDocuments } from "@/server/services/documents";
import { listTopics } from "@/server/services/topics";
import { listReviews } from "@/server/services/reviews";

type P = { id: string };

export const GET = route<P>(async (_req, { id }) => {
  const area = getArea(id);
  return Response.json({ area: { ...area, ...areaCounts(id) }, documents: listDocuments(id), topics: listTopics(id), reviews: listReviews({ areaId: id }) });
});

export const PATCH = route<P>(async (req, { id }) => {
  const input = await readJson(req, AreaPatch);
  return Response.json({ area: updateArea(id, input) });
});

export const DELETE = route<P>(async (req, { id }) => {
  await readJson(req, AreaDelete);
  return Response.json(deleteArea(id));
});
