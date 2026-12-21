import { route, readJson } from "@/server/http";
import { ProfilePatch } from "@/server/validation";
import { getProfileView, updateProfile } from "@/server/services/profile";

export const GET = route(async () => Response.json(getProfileView()));

export const PATCH = route(async (req) => {
  const input = await readJson(req, ProfilePatch);
  updateProfile(input);
  return Response.json(getProfileView());
});
