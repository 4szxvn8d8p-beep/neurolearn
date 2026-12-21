/**
 * Response types for the browser, derived from the server services
 * (type-only imports: no server code reaches the client bundle).
 */
import type { dashboard } from "@/server/services/dashboard";
import type { getSessionView, submitAttempt, requestHelp } from "@/server/services/sessions";
import type { listAreas, areaCounts, getArea } from "@/server/services/areas";
import type { listDocuments, documentDetail, ImportResult } from "@/server/services/documents";
import type { listTopics, proposeTopics, listItems } from "@/server/services/topics";
import type { listReviews } from "@/server/services/reviews";
import type { CoachAnswer } from "@/server/services/coach";
import type { getProfileView, runState, resetPreview } from "@/server/services/profile";
import type { progressStats } from "@/server/services/progress";
import type { sessionHistory } from "@/server/services/sessions";

export type DashboardData = ReturnType<typeof dashboard>;
export type SessionView = ReturnType<typeof getSessionView>;
export type QuestionView = SessionView["questions"][number];
export type AttemptResult = ReturnType<typeof submitAttempt>;
export type RoundView = NonNullable<AttemptResult["round"]>;
export type HelpResult = ReturnType<typeof requestHelp>;
export type AreaListItem = ReturnType<typeof listAreas>[number];
export type AreaDetail = {
  area: ReturnType<typeof getArea> & ReturnType<typeof areaCounts>;
  documents: ReturnType<typeof listDocuments>;
  topics: ReturnType<typeof listTopics>;
  reviews: ReturnType<typeof listReviews>;
};
export type DocumentListItem = ReturnType<typeof listDocuments>[number];
export type DocumentDetail = ReturnType<typeof documentDetail>;
export type UploadResult = ImportResult;
export type TopicItem = ReturnType<typeof listTopics>[number];
export type ProposeResult = Awaited<ReturnType<typeof proposeTopics>>;
export type ItemRow = ReturnType<typeof listItems>[number];
export type ReviewItem = ReturnType<typeof listReviews>[number];
export type { CoachAnswer };
export type ProfileView = ReturnType<typeof getProfileView>;
export type RunState = ReturnType<typeof runState>;
export type ResetPreview = ReturnType<typeof resetPreview>;
export type ProgressData = ReturnType<typeof progressStats> & { history: ReturnType<typeof sessionHistory> };
export type GameData = ReturnType<typeof import("@/server/services/gamification").gameState>;
