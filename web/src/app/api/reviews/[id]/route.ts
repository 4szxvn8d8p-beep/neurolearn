import { route, readJson } from "@/server/http";
import { ReviewPatch } from "@/server/validation";
import { moveReview } from "@/server/services/reviews";

type P = { id: string };

export const PATCH = route<P>(async (req, { id }) => {
  const { dueAt } = await readJson(req, ReviewPatch);
  return Response.json({ review: moveReview(id, dueAt) });
});
