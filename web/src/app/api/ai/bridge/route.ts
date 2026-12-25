import { route, readJson } from "@/server/http";
import { BridgePollBody } from "@/server/validation";
import { pollBridge } from "@/server/ai/browser";

export const POST = route(async (req) => {
  const report = await readJson(req, BridgePollBody);
  const job = await pollBridge(report, 25_000, req.signal);
  return Response.json({ job });
});
