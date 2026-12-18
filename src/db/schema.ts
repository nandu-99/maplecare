import { sql } from "drizzle-orm";
import type { BriefingContent } from "../briefing/content";
import {
  boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, text,
  timestamp, unique, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const instant = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const user = pgTable("auth_user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: instant("created_at").notNull().defaultNow(),
  updatedAt: instant("updated_at").notNull().defaultNow(),
});

export const session = pgTable("auth_session", {
  id: text("id").primaryKey(),
  expiresAt: instant("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: instant("created_at").notNull().defaultNow(),
  updatedAt: instant("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
}, (table) => [index("auth_session_user_idx").on(table.userId)]);

export const account = pgTable("auth_account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: instant("access_token_expires_at"),
  refreshTokenExpiresAt: instant("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: instant("created_at").notNull().defaultNow(),
  updatedAt: instant("updated_at").notNull().defaultNow(),
}, (table) => [index("auth_account_user_idx").on(table.userId)]);

export const verification = pgTable("auth_verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: instant("expires_at").notNull(),
  createdAt: instant("created_at").notNull().defaultNow(),
  updatedAt: instant("updated_at").notNull().defaultNow(),
}, (table) => [index("auth_verification_identifier_idx").on(table.identifier)]);

export const agencies = pgTable("agency", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  timeZone: text("time_zone").notNull(),
  cutoffMinutes: integer("cutoff_minutes").notNull().default(15),
  reminderMinutes: integer("reminder_minutes").notNull().default(30),
  escalationRecipient: text("escalation_recipient"),
  simulationEnabled: boolean("simulation_enabled").notNull().default(false),
});

export const role = pgEnum("agency_role", ["admin", "office", "caregiver"]);

export const memberships = pgTable("agency_membership", {
  agencyId: uuid("agency_id").notNull().references(() => agencies.id),
  userId: text("user_id").notNull().references(() => user.id),
  role: role("role").notNull(),
}, (table) => [
  primaryKey({ columns: [table.agencyId, table.userId] }),
  index("membership_user_idx").on(table.userId),
]);

export const visits = pgTable("visit", {
  id: uuid("id").primaryKey().defaultRandom(),
  agencyId: uuid("agency_id").notNull().references(() => agencies.id),
  clientName: text("client_name").notNull(),
  scheduledAt: instant("scheduled_at").notNull(),
  timingRevision: integer("timing_revision").notNull().default(0),
  isFirstVisit: boolean("is_first_visit").notNull().default(true),
  startedAt: instant("started_at"),
}, (table) => [index("visit_queue_idx").on(table.agencyId, table.isFirstVisit, table.scheduledAt)]);

export const assignments = pgTable("visit_assignment", {
  id: uuid("id").primaryKey().defaultRandom(),
  visitId: uuid("visit_id").notNull().references(() => visits.id),
  caregiverId: text("caregiver_id").notNull().references(() => user.id),
  assignedAt: instant("assigned_at").notNull().defaultNow(),
  endedAt: instant("ended_at"),
  endReason: text("end_reason", { enum: ["replaced", "canceled"] }),
}, (table) => [
  uniqueIndex("one_active_assignment").on(table.visitId).where(sql`${table.endedAt} is null`),
  index("assignment_history_idx").on(table.visitId, table.assignedAt),
]);

export const drafts = pgTable("briefing_draft", {
  visitId: uuid("visit_id").primaryKey().references(() => visits.id),
  content: jsonb("content").$type<BriefingContent>().notNull(),
  updatedAt: instant("updated_at").notNull().defaultNow(),
});

export const sourceNotes = pgTable("visit_source_note", {
  visitId: uuid("visit_id").notNull().references(() => visits.id),
  title: text("title").notNull(),
  body: text("body").notNull(),
  approvedAt: instant("approved_at").notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.visitId, table.title] })]);

export const briefings = pgTable("briefing_version", {
  id: uuid("id").primaryKey().defaultRandom(),
  visitId: uuid("visit_id").notNull().references(() => visits.id),
  version: integer("version").notNull(),
  content: jsonb("content").$type<BriefingContent>().notNull(),
  publishedAt: instant("published_at").notNull().defaultNow(),
}, (table) => [unique().on(table.visitId, table.version)]);

export const acknowledgments = pgTable("briefing_acknowledgment", {
  assignmentId: uuid("assignment_id").notNull().references(() => assignments.id),
  briefingId: uuid("briefing_id").notNull().references(() => briefings.id),
  acceptedAt: instant("accepted_at").notNull().defaultNow(),
  clientAt: instant("client_at"),
}, (table) => [primaryKey({ columns: [table.assignmentId, table.briefingId] })]);

export const questions = pgTable("visit_question", {
  id: uuid("id").primaryKey().defaultRandom(),
  assignmentId: uuid("assignment_id").notNull().references(() => assignments.id),
  body: text("body").notNull(),
  askedAt: instant("asked_at").notNull().defaultNow(),
  answer: text("answer"),
  resolvedAt: instant("resolved_at"),
}, (table) => [index("question_assignment_idx").on(table.assignmentId)]);

export const eventType = pgEnum("visit_event_type", [
  "visit_scheduled", "assignment_added", "assignment_replaced", "assignment_canceled",
  "briefing_published", "briefing_acknowledged", "acknowledgment_rejected",
  "question_asked", "question_resolved",
  "schedule_updated", "source_notes_updated", "attendance_updated", "provider_event_ignored",
  "reminder_delivered", "reminder_failed", "reminder_skipped", "issue_opened", "issue_closed", "office_follow_up",
]);

export const activity = pgTable("visit_activity", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  visitId: uuid("visit_id").notNull().references(() => visits.id),
  actorId: text("actor_id").references(() => user.id),
  type: eventType("type").notNull(),
  detail: jsonb("detail").$type<Record<string, string | number | null>>().notNull(),
  occurredAt: instant("occurred_at").notNull().defaultNow(),
}, (table) => [index("activity_visit_idx").on(table.visitId, table.id)]);

export const providerStream = pgEnum("provider_stream", ["schedule", "assignment", "notes", "attendance"]);
export type ProviderStream = (typeof providerStream.enumValues)[number];

export const providerRecords = pgTable("simulated_provider_record", {
  visitId: uuid("visit_id").notNull().references(() => visits.id),
  stream: providerStream("stream").notNull(),
  revision: integer("revision").notNull(),
  payload: jsonb("payload").notNull(),
}, (table) => [primaryKey({ columns: [table.visitId, table.stream] })]);

export const providerEvents = pgTable("provider_event", {
  visitId: uuid("visit_id").notNull().references(() => visits.id),
  stream: providerStream("stream").notNull(),
  eventId: text("event_id").notNull(),
  revision: integer("revision"),
  payload: jsonb("payload").notNull(),
  outcome: text("outcome", { enum: ["applied", "reconciled", "stale", "unchanged", "source_missing", "invalid_assignment"] }),
  receivedAt: instant("received_at").notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.visitId, table.stream, table.eventId] })]);

export const providerCursors = pgTable("provider_cursor", {
  visitId: uuid("visit_id").notNull().references(() => visits.id),
  stream: providerStream("stream").notNull(),
  revision: integer("revision").notNull(),
}, (table) => [primaryKey({ columns: [table.visitId, table.stream] })]);

export const handoffJobs = pgTable("handoff_job", {
  id: uuid("id").primaryKey().defaultRandom(),
  visitId: uuid("visit_id").notNull().references(() => visits.id),
  handoffKey: text("handoff_key").notNull(),
  kind: text("kind", { enum: ["reminder", "cutoff", "follow_up"] }).notNull(),
  dueAt: instant("due_at").notNull(),
  attempts: integer("attempts").notNull().default(0),
  leaseUntil: instant("lease_until"),
  leaseToken: uuid("lease_token"),
  finishedAt: instant("finished_at"),
  result: text("result", { enum: ["delivered", "opened", "skipped", "failed"] }),
}, (table) => [
  unique().on(table.visitId, table.handoffKey, table.kind),
  index("handoff_jobs_due_idx").on(table.dueAt).where(sql`${table.finishedAt} is null`),
]);

export const notificationAttempts = pgTable("notification_attempt", {
  jobId: uuid("job_id").notNull().references(() => handoffJobs.id),
  attempt: integer("attempt").notNull(),
  recipient: text("recipient").notNull(),
  outcome: text("outcome", { enum: ["delivered", "failed"] }).notNull(),
  attemptedAt: instant("attempted_at").notNull(),
}, (table) => [
  primaryKey({ columns: [table.jobId, table.attempt] }),
  uniqueIndex("one_delivery_per_notification").on(table.jobId).where(sql`${table.outcome} = 'delivered'`),
]);

export const handoffIssues = pgTable("handoff_issue", {
  id: uuid("id").primaryKey().defaultRandom(),
  visitId: uuid("visit_id").notNull().references(() => visits.id),
  handoffKey: text("handoff_key").notNull(),
  reason: text("reason", { enum: ["needs_coverage", "briefing_required", "acknowledgment_pending"] }).notNull(),
  recipient: text("recipient").notNull(),
  openedAt: instant("opened_at").notNull(),
  closedAt: instant("closed_at"),
  resolution: text("resolution", { enum: ["acknowledged", "superseded", "office_resolved"] }),
  resolutionNote: text("resolution_note"),
}, (table) => [
  unique().on(table.visitId, table.handoffKey),
  index("open_handoff_issues_idx").on(table.visitId).where(sql`${table.closedAt} is null`),
]);
