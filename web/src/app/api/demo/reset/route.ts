import { route } from "@/server/http";
import { resetDemo } from "@/server/services/demo";

/** Resets only the separate demo data set. */
export const POST = route(async () => {
  await resetDemo();
  return Response.json({ ok: true });
});
