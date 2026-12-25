import { route } from "@/server/http";
import { resetDemo } from "@/server/services/demo";

export const POST = route(async () => {
  await resetDemo();
  return Response.json({ ok: true });
});
