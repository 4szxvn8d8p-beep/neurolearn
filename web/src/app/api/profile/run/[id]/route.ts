import { route } from "@/server/http";
import { runState } from "@/server/services/profile";

type P = { id: string };

export const GET = route<P>(async (_req, { id }) => Response.json(runState(id)));
