import { route } from "@/server/http";
import { health } from "@/server/services/health";
import { ensureDemoSeed } from "@/server/services/demo";

export const GET = route(async () => {
  await ensureDemoSeed();
  return Response.json(await health());
});
