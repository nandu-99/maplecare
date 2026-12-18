CREATE TYPE "public"."provider_stream" AS ENUM('schedule', 'assignment', 'notes', 'attendance');--> statement-breakpoint
ALTER TYPE "public"."visit_event_type" ADD VALUE 'schedule_updated';--> statement-breakpoint
ALTER TYPE "public"."visit_event_type" ADD VALUE 'source_notes_updated';--> statement-breakpoint
ALTER TYPE "public"."visit_event_type" ADD VALUE 'attendance_updated';--> statement-breakpoint
ALTER TYPE "public"."visit_event_type" ADD VALUE 'provider_event_ignored';--> statement-breakpoint
ALTER TYPE "public"."visit_event_type" ADD VALUE 'reminder_delivered';--> statement-breakpoint
ALTER TYPE "public"."visit_event_type" ADD VALUE 'reminder_failed';--> statement-breakpoint
ALTER TYPE "public"."visit_event_type" ADD VALUE 'reminder_skipped';--> statement-breakpoint
ALTER TYPE "public"."visit_event_type" ADD VALUE 'issue_opened';--> statement-breakpoint
ALTER TYPE "public"."visit_event_type" ADD VALUE 'issue_closed';--> statement-breakpoint
ALTER TYPE "public"."visit_event_type" ADD VALUE 'office_follow_up';--> statement-breakpoint
CREATE TABLE "handoff_issue" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"handoff_key" text NOT NULL,
	"reason" text NOT NULL,
	"recipient" text NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"closed_at" timestamp with time zone,
	"resolution" text,
	"resolution_note" text,
	CONSTRAINT "handoff_issue_visit_id_handoff_key_unique" UNIQUE("visit_id","handoff_key")
);
--> statement-breakpoint
CREATE TABLE "handoff_job" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"handoff_key" text NOT NULL,
	"kind" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"lease_until" timestamp with time zone,
	"lease_token" uuid,
	"finished_at" timestamp with time zone,
	"result" text,
	CONSTRAINT "handoff_job_visit_id_handoff_key_kind_unique" UNIQUE("visit_id","handoff_key","kind")
);
--> statement-breakpoint
CREATE TABLE "notification_attempt" (
	"job_id" uuid NOT NULL,
	"attempt" integer NOT NULL,
	"recipient" text NOT NULL,
	"outcome" text NOT NULL,
	"attempted_at" timestamp with time zone NOT NULL,
	CONSTRAINT "notification_attempt_job_id_attempt_pk" PRIMARY KEY("job_id","attempt")
);
--> statement-breakpoint
CREATE TABLE "provider_cursor" (
	"visit_id" uuid NOT NULL,
	"stream" "provider_stream" NOT NULL,
	"revision" integer NOT NULL,
	CONSTRAINT "provider_cursor_visit_id_stream_pk" PRIMARY KEY("visit_id","stream")
);
--> statement-breakpoint
CREATE TABLE "provider_event" (
	"visit_id" uuid NOT NULL,
	"stream" "provider_stream" NOT NULL,
	"event_id" text NOT NULL,
	"revision" integer,
	"payload" jsonb NOT NULL,
	"outcome" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_event_visit_id_stream_event_id_pk" PRIMARY KEY("visit_id","stream","event_id")
);
--> statement-breakpoint
CREATE TABLE "simulated_provider_record" (
	"visit_id" uuid NOT NULL,
	"stream" "provider_stream" NOT NULL,
	"revision" integer NOT NULL,
	"payload" jsonb NOT NULL,
	CONSTRAINT "simulated_provider_record_visit_id_stream_pk" PRIMARY KEY("visit_id","stream")
);
--> statement-breakpoint
ALTER TABLE "visit_activity" ALTER COLUMN "actor_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "agency" ADD COLUMN "cutoff_minutes" integer DEFAULT 15 NOT NULL;--> statement-breakpoint
ALTER TABLE "agency" ADD COLUMN "reminder_minutes" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "agency" ADD COLUMN "escalation_recipient" text;--> statement-breakpoint
ALTER TABLE "agency" ADD COLUMN "simulation_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "handoff_issue" ADD CONSTRAINT "handoff_issue_visit_id_visit_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visit"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handoff_job" ADD CONSTRAINT "handoff_job_visit_id_visit_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visit"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_attempt" ADD CONSTRAINT "notification_attempt_job_id_handoff_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."handoff_job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_cursor" ADD CONSTRAINT "provider_cursor_visit_id_visit_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visit"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_event" ADD CONSTRAINT "provider_event_visit_id_visit_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visit"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulated_provider_record" ADD CONSTRAINT "simulated_provider_record_visit_id_visit_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visit"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "open_handoff_issues_idx" ON "handoff_issue" USING btree ("visit_id") WHERE "handoff_issue"."closed_at" is null;--> statement-breakpoint
CREATE INDEX "handoff_jobs_due_idx" ON "handoff_job" USING btree ("due_at") WHERE "handoff_job"."finished_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "one_delivery_per_notification" ON "notification_attempt" USING btree ("job_id") WHERE "notification_attempt"."outcome" = 'delivered';