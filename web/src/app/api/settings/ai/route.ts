import { route, readJson } from "@/server/http";
import { AiChoiceBody } from "@/server/validation";
import { getAiChoice, setAiChoice } from "@/server/services/ai-settings";

export const GET = route(() => Response.json({ provider: getAiChoice() }));

export const PUT = route(async (req) => {
  const { provider } = await readJson(req, AiChoiceBody);
  return Response.json({ provider: setAiChoice(provider) });
});
