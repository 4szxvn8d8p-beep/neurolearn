import { z } from "zod";
import { route } from "@/server/http";
import { gameState } from "@/server/services/gamification";
import { ensureDemoSeed } from "@/server/services/demo";

const Query = z.object({ tz: z.coerce.number().int().min(-14 * 60).max(14 * 60).default(0) });

export const GET = route(async (req) => {
  await ensureDemoSeed();
  const { tz } = Query.parse({ tz: new URL(req.url).searchParams.get("tz") ?? undefined });
  return Response.json(gameState(tz));
});
