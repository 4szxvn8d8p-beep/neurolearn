import { route, readJson } from "@/server/http";
import { ProfileTrialBody } from "@/server/validation";
import { recordTrial } from "@/server/services/profile";

export const POST = route(async (req) => {
  const input = await readJson(req, ProfileTrialBody);
  return Response.json(recordTrial(input), { status: 201 });
});
