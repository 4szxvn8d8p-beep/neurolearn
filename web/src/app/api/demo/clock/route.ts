import { route, readJson } from "@/server/http";
import { AppError } from "@/server/errors";
import { ClockBody } from "@/server/validation";
import { setClockOffset } from "@/server/clock";
import { isDemo } from "@/server/services/demo";
import { health } from "@/server/services/health";

/** Demo clock: visible, simulated time. Only in demo mode. */
export const POST = route(async (req) => {
  if (!isDemo()) throw new AppError("demo_only", 403);
  const { offsetHours } = await readJson(req, ClockBody);
  setClockOffset(offsetHours * 3600 * 1000);
  return Response.json(await health());
});
