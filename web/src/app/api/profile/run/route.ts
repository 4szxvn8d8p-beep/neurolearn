import { route, readJson } from "@/server/http";
import { ProfileRunBody } from "@/server/validation";
import { startOrResumeRun } from "@/server/services/profile";

export const POST = route(async (req) => Response.json(startOrResumeRun((await readJson(req, ProfileRunBody)).mode)));
