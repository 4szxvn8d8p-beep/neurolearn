import { route, readJson } from "@/server/http";
import { ProfilePatch } from "@/server/validation";
import { getProfileView, setTourSeen, updateProfile } from "@/server/services/profile";

export const GET = route(async () => Response.json(getProfileView()));

export const PATCH = route(async (req) => {
  const { tourSeen, ...input } = await readJson(req, ProfilePatch);
  updateProfile(input);
  if (tourSeen !== undefined) setTourSeen(tourSeen);
  return Response.json(getProfileView());
});
