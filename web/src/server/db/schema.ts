import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { EXAM_TYPES } from "../../domain/exam";

/**
 * Data model (spec page 7). Times are stored as UTC epoch milliseconds.
 * Everything that belongs to a learning area cascades on delete.
 */

const now = sql`(cast(unixepoch('subsec') * 1000 as integer))`;

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/** One local profile. No real name, no birth date. */
export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  locale: text("locale").notNull().default("de"),
  onboarding: text("onboarding", { enum: ["new", "skipped", "in_progress", "done"] }).notNull().default("new"),
  preferredFormat: text("preferred_format", { enum: ["text", "diagram", "audio", "video", "practice"] }),
  /** age band chosen on the first start (no birth date): adapts the test and the wording */
  ageGroup: text("age_group", { enum: ["junior", "middle", "senior"] }),
  motivation: integer("motivation"),
  concentration: integer("concentration"),
  studyMinutes: integer("study_minutes"),
  methods: text("methods", { mode: "json" }).$type<string[]>(),
  habits: text("habits"),
  createdAt: integer("created_at").notNull().default(now),
});

export const profileRuns = sqliteTable("profile_runs", {
  id: text("id").primaryKey(),
  runIndex: integer("run_index").notNull(),
  order: text("order", { mode: "json" }).$type<string[]>().notNull(),
  assignment: text("assignment", { mode: "json" }).$type<Record<string, string>>().notNull(),
  status: text("status", { enum: ["active", "done", "abandoned"] }).notNull().default("active"),
  startFormat: text("start_format"),
  startBasis: text("start_basis"),
  accessibilitySwitch: integer("accessibility_switch", { mode: "boolean" }).notNull().default(false),
  /** age band at the start of the run; null = runs before age bands (treated as "middle") */
  ageGroup: text("age_group", { enum: ["junior", "middle", "senior"] }),
  startedAt: integer("started_at").notNull(),
  finishedAt: integer("finished_at"),
});

export const profileTrials = sqliteTable(
  "profile_trials",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    runId: text("run_id")
      .notNull()
      .references(() => profileRuns.id, { onDelete: "cascade" }),
    network: text("network").notNull(),
    format: text("format", { enum: ["text", "diagram", "audio", "video", "practice"] }).notNull(),
    position: integer("position").notNull(),
    item: text("item").notNull(),
    phase: text("phase", { enum: ["learn", "recall"] }).notNull(),
    choice: text("choice").notNull(),
    correct: integer("correct", { mode: "boolean" }).notNull(),
    elapsedMs: integer("elapsed_ms").notNull(),
    confidence: integer("confidence"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [uniqueIndex("profile_trials_unique").on(t.runId, t.network, t.item, t.phase)],
);

export const areas = sqliteTable("areas", {
  id: text("id").primaryKey(),
  kind: text("kind", { enum: ["subject", "topic", "exam"] }).notNull(),
  title: text("title").notNull(),
  description: text("description"),
  examAt: integer("exam_at"),
  /** only for kind "exam": quiz, unit test, midterm, … (null = not stated) */
  examType: text("exam_type", { enum: EXAM_TYPES }),
  state: text("state", { enum: ["active", "deleting"] }).notNull().default("active"),
  isExample: integer("is_example", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const documents = sqliteTable(
  "documents",
  {
    id: text("id").primaryKey(),
    areaId: text("area_id")
      .notNull()
      .references(() => areas.id, { onDelete: "cascade" }),
    originalName: text("original_name").notNull(),
    storageKey: text("storage_key").notNull(),
    digest: text("digest").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    state: text("state", { enum: ["received", "extracting", "ready", "failed"] }).notNull(),
    pageCount: integer("page_count"),
    errorCode: text("error_code"),
    warnings: text("warnings", { mode: "json" }).$type<string[]>(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [uniqueIndex("documents_area_digest").on(t.areaId, t.digest)],
);

export const pages = sqliteTable(
  "pages",
  {
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    pageNo: integer("page_no").notNull(),
    charCount: integer("char_count").notNull(),
    selected: integer("selected", { mode: "boolean" }).notNull().default(true),
    heading: text("heading"),
    warning: text("warning"),
  },
  (t) => [primaryKey({ columns: [t.documentId, t.pageNo] })],
);

export const chunks = sqliteTable(
  "chunks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    pageNo: integer("page_no").notNull(),
    ordinal: integer("ordinal").notNull(),
    body: text("body").notNull(),
  },
  (t) => [index("chunks_document_page").on(t.documentId, t.pageNo)],
);

export const topics = sqliteTable("topics", {
  id: text("id").primaryKey(),
  areaId: text("area_id")
    .notNull()
    .references(() => areas.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  goal: text("goal").notNull(),
  status: text("status", { enum: ["draft", "confirmed"] }).notNull().default("draft"),
  origin: text("origin", { enum: ["heuristic", "model", "manual", "prepared"] }).notNull(),
  level: text("level").notNull().default("A"),
  scaleDenominator: integer("scale_denominator"),
  warnings: text("warnings", { mode: "json" }).$type<string[]>(),
  createdAt: integer("created_at").notNull(),
});

export const topicSources = sqliteTable(
  "topic_sources",
  {
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    chunkId: integer("chunk_id")
      .notNull()
      .references(() => chunks.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.topicId, t.chunkId] })],
);

/** Quiz items (fill-in tasks from the source or model drafts): unusable until the learner approves them. */
export const items = sqliteTable("items", {
  id: text("id").primaryKey(),
  topicId: text("topic_id")
    .notNull()
    .references(() => topics.id, { onDelete: "cascade" }),
  prompt: text("prompt").notNull(),
  options: text("options", { mode: "json" }).$type<string[]>().notNull(),
  answerIndex: integer("answer_index").notNull(),
  chunkId: integer("chunk_id")
    .notNull()
    .references(() => chunks.id, { onDelete: "cascade" }),
  quote: text("quote").notNull(),
  status: text("status", { enum: ["draft", "approved", "rejected"] }).notNull().default("draft"),
  /** cloze = built by rules from a source sentence, model = drafted by the language model */
  origin: text("origin", { enum: ["model", "cloze"] }).notNull().default("model"),
  createdAt: integer("created_at").notNull(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    format: text("format", { enum: ["text", "diagram", "audio", "video", "practice"] }).notNull(),
    level: text("level").notNull(),
    kind: text("kind", { enum: ["now", "review"] }).notNull(),
    variant: text("variant").notNull(),
    originId: text("origin_id"),
    previousId: text("previous_id"),
    seed: integer("seed").notNull(),
    formatSwitched: integer("format_switched", { mode: "boolean" }).notNull().default(false),
    assisted: integer("assisted", { mode: "boolean" }).notNull().default(false),
    simulated: integer("simulated", { mode: "boolean" }).notNull().default(false),
    prepared: integer("prepared", { mode: "boolean" }).notNull().default(false),
    startedAt: integer("started_at").notNull(),
    finishedAt: integer("finished_at"),
  },
  (t) => [index("sessions_topic").on(t.topicId), index("sessions_origin").on(t.originId)],
);

export const questions = sqliteTable("questions", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  kind: text("kind", { enum: ["choice", "number", "match", "item"] }).notNull(),
  /** what the browser may see before answering */
  public: text("public", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  /** server-side solution key, never sent before the attempt */
  answer: text("answer", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  /** steps, misconceptions and the quote, revealed after the attempt */
  solution: text("solution", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  chunkId: integer("chunk_id").references(() => chunks.id, { onDelete: "set null" }),
});

export const helpEvents = sqliteTable("help_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  questionId: text("question_id")
    .notNull()
    .references(() => questions.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["hint", "solution", "evidence", "coach"] }).notNull(),
  createdAt: integer("created_at").notNull(),
});

export const attempts = sqliteTable("attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  questionId: text("question_id")
    .notNull()
    .unique()
    .references(() => questions.id, { onDelete: "cascade" }),
  requestId: text("request_id").notNull(),
  answer: text("answer", { mode: "json" }).$type<unknown>().notNull(),
  correct: integer("correct", { mode: "boolean" }).notNull(),
  elapsedMs: integer("elapsed_ms").notNull(),
  confidence: integer("confidence"),
  assisted: integer("assisted", { mode: "boolean" }).notNull(),
  createdAt: integer("created_at").notNull(),
});

export const decisions = sqliteTable("decisions", {
  sessionId: text("session_id")
    .primaryKey()
    .references(() => sessions.id, { onDelete: "cascade" }),
  action: text("action").notNull(),
  reason: text("reason").notNull(),
  ruleVersion: text("rule_version").notNull(),
  correct: integer("correct").notNull(),
  total: integer("total").notNull(),
  confidentError: integer("confident_error", { mode: "boolean" }).notNull(),
  assisted: integer("assisted", { mode: "boolean" }).notNull(),
  stage: integer("stage").notNull(),
  dueAt: integer("due_at").notNull(),
  suggestedFormat: text("suggested_format"),
  createdAt: integer("created_at").notNull(),
});

/** One active review per topic. */
export const reviews = sqliteTable("reviews", {
  id: text("id").primaryKey(),
  topicId: text("topic_id")
    .notNull()
    .unique()
    .references(() => topics.id, { onDelete: "cascade" }),
  originSessionId: text("origin_session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  stage: integer("stage").notNull(),
  dueAt: integer("due_at").notNull(),
  overrideAt: integer("override_at"),
  updatedAt: integer("updated_at").notNull(),
});
