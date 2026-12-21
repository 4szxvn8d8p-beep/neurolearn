import { route } from "@/server/http";
import { markAccessibilitySwitch } from "@/server/services/profile";

type P = { id: string };

export const POST = route<P>(async (_req, { id }) => Response.json(markAccessibilitySwitch(id)));
