import { REVIEW_DAYS, type Stage } from "./decision";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Due date in UTC: completion time plus 24-hour steps for the stage. */
export function dueAt(finishedAt: Date, stage: Stage): Date {
  return new Date(finishedAt.getTime() + REVIEW_DAYS[stage] * DAY);
}

export type EligibilityInput = {
  /** the origin unit (kind "now") the review belongs to */
  originFinishedAt: Date;
  originFormat: string;
  originSimulated: boolean;
  /** the review session */
  reviewStartedAt: Date;
  reviewFormat: string;
  reviewAssisted: boolean;
  reviewSimulated: boolean;
  /** true only for the first review that references this origin */
  isFirstReviewOfOrigin: boolean;
  /** profile trials never count as reviews */
  isProfileTrial?: boolean;
};

export type EligibilityReason =
  | "ok"
  | "profile_trial"
  | "not_first_review"
  | "simulated_time"
  | "assisted"
  | "mixed_format"
  | "too_early"
  | "too_late";

/**
 * Only a real, free, first review 24–48 h after the unique origin session
 * qualifies for the format comparison (README "Grenzen der Regeln", spec page 6).
 */
export function reviewEligibility(i: EligibilityInput): EligibilityReason {
  if (i.isProfileTrial) return "profile_trial";
  if (!i.isFirstReviewOfOrigin) return "not_first_review";
  if (i.originSimulated || i.reviewSimulated) return "simulated_time";
  if (i.reviewAssisted) return "assisted";
  if (i.originFormat !== i.reviewFormat) return "mixed_format";
  const gap = i.reviewStartedAt.getTime() - i.originFinishedAt.getTime();
  if (gap < 24 * HOUR) return "too_early";
  if (gap > 48 * HOUR) return "too_late";
  return "ok";
}
