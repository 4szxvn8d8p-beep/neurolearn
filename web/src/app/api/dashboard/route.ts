import { route } from "@/server/http";
import { dashboard } from "@/server/services/dashboard";
import { ensureDemoSeed } from "@/server/services/demo";

export const GET = route(async () => {
  await ensureDemoSeed();
  return Response.json(dashboard());
});
