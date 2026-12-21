import { route } from "@/server/http";
import { getSessionView } from "@/server/services/sessions";

type P = { id: string };

export const GET = route<P>(async (_req, { id }) => Response.json(getSessionView(id)));
