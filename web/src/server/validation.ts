import { DEFAULT_LOCALE } from "@/i18n";
import { z } from "zod";
import { EXAM_TYPES } from "@/domain/exam";

/** Server-side input validation for all API routes. Messages are i18n keys. */

const title = z.string().trim().min(1, "error.title_required").max(120, "error.title_too_long");

export const AreaCreate = z.object({
  title,
  kind: z.enum(["subject", "topic", "exam"], { message: "error.kind_invalid" }),
  description: z.string().trim().max(500, "error.too_long").optional().nullable(),
  examAt: z.iso.date({ message: "error.date_invalid" }).optional().nullable(),
  examType: z.enum(EXAM_TYPES).optional().nullable(),
});

export const AreaPatch = z
  .object({
    title: title.optional(),
    kind: z.enum(["subject", "topic", "exam"]).optional(),
    description: z.string().trim().max(500, "error.too_long").optional().nullable(),
    examAt: z.iso.date({ message: "error.date_invalid" }).optional().nullable(),
    examType: z.enum(EXAM_TYPES).optional().nullable(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "error.empty_patch" });

export const AreaDelete = z.object({ confirm: z.literal(true, { message: "error.confirm_required" }) });

export const PageSelection = z.object({
  selected: z.array(z.number().int().min(1).max(10_000)).max(10_000),
});

export const TopicProposalRequest = z.object({
  documentIds: z.array(z.uuid()).max(50).optional(),
  locale: z.enum(["de", "en", "fr"]).default(DEFAULT_LOCALE),
});

/** "model" needs the language model, "cloze" builds fill-in tasks from source sentences. */
export const ItemDraftRequest = z.object({
  locale: z.enum(["de", "en", "fr"]).default(DEFAULT_LOCALE),
  method: z.enum(["model", "cloze"]).default("model"),
});

export const ItemsApprove = z.object({ status: z.literal("approved") });

export const ItemPatch = z.object({ status: z.enum(["approved", "rejected"]) });

const PageRef = z.object({ documentId: z.uuid(), pageNo: z.number().int().min(1) });

export const TopicManual = z.object({
  title,
  goal: z.string().trim().min(1, "error.goal_required").max(300),
  pages: z.array(PageRef).min(1, "error.source_required").max(80),
});

export const TopicPatch = z.object({
  title: title.optional(),
  goal: z.string().trim().min(1, "error.goal_required").max(300).optional(),
  status: z.enum(["draft", "confirmed"]).optional(),
  pages: z.array(PageRef).min(1, "error.source_required").max(80).optional(),
});

export const Format = z.enum(["text", "diagram", "audio", "video", "practice"]);

export const SessionCreate = z.object({
  format: Format.optional(),
  kind: z.enum(["now", "review"]).default("now"),
  variant: z.enum(["base", "contrast", "simplify", "transfer", "retry_unaided", "switch_format"]).optional(),
  previousId: z.uuid().optional(),
});

export const SessionFormat = z.object({ format: Format });

export const AttemptBody = z.object({
  requestId: z.string().min(1).max(100),
  questionId: z.uuid(),
  answer: z.union([
    z.object({ optionId: z.string().max(10) }),
    z.object({ value: z.number().finite() }),
    z.object({ pairs: z.record(z.string().max(10), z.string().max(10)) }),
    z.object({ index: z.number().int().min(0).max(10) }),
  ]),
  confidence: z.number().int().min(1).max(5).nullable().optional(),
  elapsedMs: z.number().int().min(0).max(24 * 3600 * 1000),
});

export const HelpBody = z.object({ kind: z.enum(["hint", "solution", "evidence"]) });

export const ReviewPatch = z.object({ dueAt: z.iso.datetime({ offset: true }) });

export const CoachBody = z.object({
  question: z.string().trim().min(1, "error.question_required").max(1000),
  mode: z.enum(["ask", "summarize", "explain", "goals"]).default("ask"),
  topicId: z.uuid().optional(),
  questionId: z.uuid().optional(),
  documentIds: z.array(z.uuid()).max(50).optional(),
  chunkId: z.number().int().positive().optional(),
  locale: z.enum(["de", "en", "fr"]).default(DEFAULT_LOCALE),
});

/** mode is sent when the learner starts from the intro; without it the open run is only loaded */
export const ProfileRunBody = z.object({ mode: z.enum(["sound", "silent"]).optional() });

export const ProfileTrialBody = z.object({
  runId: z.uuid(),
  network: z.enum(["m1", "m2", "m3", "m4", "m5"]),
  item: z.enum(["second", "after_second", "branch_target", "odd_one", "start", "end"]),
  phase: z.enum(["learn", "recall"]),
  choice: z.string().max(20),
  elapsedMs: z.number().int().min(0).max(3600 * 1000),
  confidence: z.number().int().min(1).max(5).nullable().optional(),
});

export const ProfilePatch = z.object({
  locale: z.enum(["de", "en", "fr"]).optional(),
  onboarding: z.enum(["new", "skipped", "in_progress", "done"]).optional(),
  ageGroup: z.enum(["junior", "middle", "senior"]).nullable().optional(),
  tourSeen: z.boolean().optional(),
  preferredFormat: Format.nullable().optional(),
  motivation: z.number().int().min(1).max(5).nullable().optional(),
  concentration: z.number().int().min(1).max(5).nullable().optional(),
  studyMinutes: z.number().int().min(0).max(600).nullable().optional(),
  methods: z.array(z.enum(["reading", "sketching", "practice", "flashcards", "explaining", "summaries"])).max(6).nullable().optional(),
  habits: z.enum(["daily", "few_per_week", "before_exams", "irregular"]).nullable().optional(),
});

export const ProfileReset = z.object({ confirm: z.literal(true, { message: "error.confirm_required" }) });

export const ClockBody = z.object({ offsetHours: z.number().min(0).max(24 * 30) });

export const AiChoiceBody = z.object({ provider: z.enum(["browser", "ollama"]) });

export const BridgePollBody = z.object({
  state: z.enum(["needs_download", "loading", "ready", "unsupported", "error"]),
  progress: z.number().min(0).max(1),
  model: z.enum(["Qwen2.5-1.5B-Instruct-q4f16_1-MLC", "Qwen2.5-1.5B-Instruct-q4f32_1-MLC"]).optional(),
});

export const BridgeResultBody = z.union([
  z.object({ id: z.uuid(), content: z.string().max(40_000) }),
  z.object({ id: z.uuid(), error: z.enum(["invalid_output", "timeout", "offline"]) }),
]);

export const NeoChatBody = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "neo"]), content: z.string().trim().min(1).max(1000) }))
    .min(1)
    .max(12),
  path: z.string().max(300).regex(/^\//),
  locale: z.enum(["de", "en", "fr"]),
  tz: z.number().int().min(-14 * 60).max(14 * 60).optional(),
});
