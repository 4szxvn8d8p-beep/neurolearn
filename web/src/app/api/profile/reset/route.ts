import { route, readJson } from "@/server/http";
import { ProfileReset } from "@/server/validation";
import { resetAllData, resetPreview } from "@/server/services/profile";

/** Counts the affected data before the reset is confirmed. */
export const GET = route(async () => Response.json(resetPreview()));

export const POST = route(async (req) => {
  await readJson(req, ProfileReset);
  return Response.json({ remaining: resetAllData() });
});
