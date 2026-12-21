import { route } from "@/server/http";
import { progressStats } from "@/server/services/progress";
import { sessionHistory } from "@/server/services/sessions";

export const GET = route(async () => Response.json({ ...progressStats(), history: sessionHistory(50) }));
