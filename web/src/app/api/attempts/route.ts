import { route, readJson } from "@/server/http";
import { AttemptBody } from "@/server/validation";
import { submitAttempt } from "@/server/services/sessions";

/** Grades exactly one question. After the last answer: nextAction, reason, stage, dueAt. */
export const POST = route(async (req) => {
  const input = await readJson(req, AttemptBody);
  return Response.json(submitAttempt(input as Parameters<typeof submitAttempt>[0]));
});
