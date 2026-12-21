import { route } from "@/server/http";
import { startOrResumeRun } from "@/server/services/profile";

/** Starts a new profile run or resumes the active one. */
export const POST = route(async () => Response.json(startOrResumeRun()));
