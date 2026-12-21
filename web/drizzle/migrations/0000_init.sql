CREATE TABLE `areas` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`exam_at` integer,
	`state` text DEFAULT 'active' NOT NULL,
	`is_example` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`question_id` text NOT NULL,
	`request_id` text NOT NULL,
	`answer` text NOT NULL,
	`correct` integer NOT NULL,
	`elapsed_ms` integer NOT NULL,
	`confidence` integer,
	`assisted` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attempts_question_id_unique` ON `attempts` (`question_id`);--> statement-breakpoint
CREATE TABLE `chunks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`document_id` text NOT NULL,
	`page_no` integer NOT NULL,
	`ordinal` integer NOT NULL,
	`body` text NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `chunks_document_page` ON `chunks` (`document_id`,`page_no`);--> statement-breakpoint
CREATE TABLE `decisions` (
	`session_id` text PRIMARY KEY NOT NULL,
	`action` text NOT NULL,
	`reason` text NOT NULL,
	`rule_version` text NOT NULL,
	`correct` integer NOT NULL,
	`total` integer NOT NULL,
	`confident_error` integer NOT NULL,
	`assisted` integer NOT NULL,
	`stage` integer NOT NULL,
	`due_at` integer NOT NULL,
	`suggested_format` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `documents` (
	`id` text PRIMARY KEY NOT NULL,
	`area_id` text NOT NULL,
	`original_name` text NOT NULL,
	`storage_key` text NOT NULL,
	`digest` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`state` text NOT NULL,
	`page_count` integer,
	`error_code` text,
	`warnings` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`area_id`) REFERENCES `areas`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `documents_area_digest` ON `documents` (`area_id`,`digest`);--> statement-breakpoint
CREATE TABLE `help_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`question_id` text NOT NULL,
	`kind` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `items` (
	`id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`prompt` text NOT NULL,
	`options` text NOT NULL,
	`answer_index` integer NOT NULL,
	`chunk_id` integer NOT NULL,
	`quote` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`chunk_id`) REFERENCES `chunks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `pages` (
	`document_id` text NOT NULL,
	`page_no` integer NOT NULL,
	`char_count` integer NOT NULL,
	`selected` integer DEFAULT true NOT NULL,
	`heading` text,
	`warning` text,
	PRIMARY KEY(`document_id`, `page_no`),
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `profile` (
	`id` integer PRIMARY KEY NOT NULL,
	`locale` text DEFAULT 'de' NOT NULL,
	`onboarding` text DEFAULT 'new' NOT NULL,
	`preferred_format` text,
	`motivation` integer,
	`concentration` integer,
	`study_minutes` integer,
	`methods` text,
	`habits` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `profile_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`run_index` integer NOT NULL,
	`order` text NOT NULL,
	`assignment` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`start_format` text,
	`start_basis` text,
	`accessibility_switch` integer DEFAULT false NOT NULL,
	`started_at` integer NOT NULL,
	`finished_at` integer
);
--> statement-breakpoint
CREATE TABLE `profile_trials` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` text NOT NULL,
	`network` text NOT NULL,
	`format` text NOT NULL,
	`position` integer NOT NULL,
	`item` text NOT NULL,
	`phase` text NOT NULL,
	`choice` text NOT NULL,
	`correct` integer NOT NULL,
	`elapsed_ms` integer NOT NULL,
	`confidence` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `profile_runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profile_trials_unique` ON `profile_trials` (`run_id`,`network`,`item`,`phase`);--> statement-breakpoint
CREATE TABLE `questions` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`position` integer NOT NULL,
	`kind` text NOT NULL,
	`public` text NOT NULL,
	`answer` text NOT NULL,
	`solution` text NOT NULL,
	`chunk_id` integer,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`chunk_id`) REFERENCES `chunks`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`origin_session_id` text NOT NULL,
	`stage` integer NOT NULL,
	`due_at` integer NOT NULL,
	`override_at` integer,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`origin_session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reviews_topic_id_unique` ON `reviews` (`topic_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`format` text NOT NULL,
	`level` text NOT NULL,
	`kind` text NOT NULL,
	`variant` text NOT NULL,
	`origin_id` text,
	`previous_id` text,
	`seed` integer NOT NULL,
	`format_switched` integer DEFAULT false NOT NULL,
	`assisted` integer DEFAULT false NOT NULL,
	`simulated` integer DEFAULT false NOT NULL,
	`prepared` integer DEFAULT false NOT NULL,
	`started_at` integer NOT NULL,
	`finished_at` integer,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sessions_topic` ON `sessions` (`topic_id`);--> statement-breakpoint
CREATE INDEX `sessions_origin` ON `sessions` (`origin_id`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `topic_sources` (
	`topic_id` text NOT NULL,
	`chunk_id` integer NOT NULL,
	PRIMARY KEY(`topic_id`, `chunk_id`),
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`chunk_id`) REFERENCES `chunks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`area_id` text NOT NULL,
	`title` text NOT NULL,
	`goal` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`origin` text NOT NULL,
	`level` text DEFAULT 'A' NOT NULL,
	`scale_denominator` integer,
	`warnings` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`area_id`) REFERENCES `areas`(`id`) ON UPDATE no action ON DELETE cascade
);
