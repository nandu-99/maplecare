import { and, asc, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { db, type Transaction } from "../db";
import { evidenceMatchesNotes, sameBriefing, type BriefingContent } from "../briefing/content";
import {
  acknowledgments, activity, agencies, assignments, briefings, drafts, handoffIssues, handoffJobs, memberships,
  questions, sourceNotes, user, visits,
} from "../db/schema";
import { configureHandoffPolicy, manuallyResolveIssue, queueFollowUp, syncHandoff } from "./handoff-jobs";
import { briefingStatus } from "./status";
import { currentAssignment, currentBriefing, record } from "./visit-state";

export class WorkflowError extends Error {
  constructor(public readonly status: 403 | 404 | 409, message: string) {
    super(message);
  }
}

export async function membership(tx: Transaction, actorId: string, agencyId: string, lock = false) {
  const query = tx.select().from(memberships).where(and(
    eq(memberships.agencyId, agencyId), eq(memberships.userId, actorId),
  ));
  const [member] = await (lock ? query.for("share") : query);
  if (!member) throw new WorkflowError(404, "Agency or visit not found.");
  return member;
}

type Role = typeof memberships.$inferSelect.role;

export function requireRole(role: Role, allowed: Role[]) {
  if (!allowed.includes(role)) throw new WorkflowError(403, "Your role cannot perform this action.");
}

export async function lockVisit(tx: Transaction, actorId: string, visitId: string, forWrite: boolean) {
  // Scope the row lock to memberships so a guessed visit ID cannot lock another agency's data.
  const [row] = await tx.select({ visit: visits, role: memberships.role }).from(visits)
    .innerJoin(memberships, and(eq(memberships.agencyId, visits.agencyId), eq(memberships.userId, actorId)))
    .where(eq(visits.id, visitId)).for(forWrite ? "update" : "share", { of: visits });
  if (!row) throw new WorkflowError(404, "Visit not found.");
  return row;
}

async function handoff(tx: Transaction, visitId: string) {
  const assignment = await currentAssignment(tx, visitId);
  const briefing = await currentBriefing(tx, visitId);
  const threads = assignment
    ? await tx.select().from(questions).where(eq(questions.assignmentId, assignment.id))
      .orderBy(asc(questions.askedAt), asc(questions.id))
    : [];
  const [acknowledgment] = assignment && briefing
    ? await tx.select().from(acknowledgments).where(and(
      eq(acknowledgments.assignmentId, assignment.id), eq(acknowledgments.briefingId, briefing.id),
    ))
    : [];
  return { assignment, briefing, acknowledgment, threads, readiness: briefingStatus({
    assigned: Boolean(assignment), published: Boolean(briefing), acknowledged: Boolean(acknowledgment),
    blockingQuestion: threads.some((thread) => !thread.resolvedAt),
  }) };
}

export async function listAgencies(actorId: string) {
  return db.select({ id: agencies.id, name: agencies.name, timeZone: agencies.timeZone, role: memberships.role })
    .from(memberships).innerJoin(agencies, eq(agencies.id, memberships.agencyId))
    .where(eq(memberships.userId, actorId)).orderBy(asc(agencies.name));
}

export async function setAgencyTimeZone(actorId: string, agencyId: string, timeZone: string) {
  return db.transaction(async (tx) => {
    requireRole((await membership(tx, actorId, agencyId)).role, ["admin"]);
    const [agency] = await tx.update(agencies).set({ timeZone }).where(eq(agencies.id, agencyId)).returning();
    return agency;
  });
}

export async function setHandoffPolicy(actorId: string, agencyId: string, config: {
  reminderMinutes: number; cutoffMinutes: number; escalationRecipient: string | null; timeZone?: string;
}) {
  return db.transaction(async (tx) => {
    requireRole((await membership(tx, actorId, agencyId)).role, ["admin"]);
    return configureHandoffPolicy(tx, agencyId, actorId, config);
  });
}

export async function scheduleVisit(actorId: string, agencyId: string, input: {
  clientName: string; scheduledAt: Date; isFirstVisit: boolean;
}) {
  return db.transaction(async (tx) => {
    requireRole((await membership(tx, actorId, agencyId)).role, ["admin", "office"]);
    await tx.select({ id: agencies.id }).from(agencies).where(eq(agencies.id, agencyId)).for("share");
    const [visit] = await tx.insert(visits).values({ agencyId, ...input }).returning();
    await record(tx, actorId, visit.id, "visit_scheduled", { scheduledAt: input.scheduledAt.toISOString() });
    await syncHandoff(tx, visit, actorId);
    return visit;
  });
}

type VisitQueueRow = Pick<typeof visits.$inferSelect, "id" | "clientName" | "scheduledAt" | "startedAt"> & {
  caregiverName?: string | null;
  readiness?: ReturnType<typeof briefingStatus>;
  cutoffMissed?: boolean;
};

export async function listVisits(actorId: string, agencyId: string): Promise<VisitQueueRow[]> {
  return db.transaction(async (tx) => {
    const member = await membership(tx, actorId, agencyId);
    const filter = and(eq(visits.agencyId, agencyId), eq(visits.isFirstVisit, true));
    if (member.role === "caregiver") {
      return tx.select({ id: visits.id, clientName: visits.clientName, scheduledAt: visits.scheduledAt,
        startedAt: visits.startedAt }).from(visits)
        .innerJoin(assignments, and(eq(assignments.visitId, visits.id), eq(assignments.caregiverId, actorId),
          isNull(assignments.endedAt)))
        .where(filter).orderBy(asc(visits.scheduledAt));
    }
    const latest = tx.selectDistinctOn([briefings.visitId], { visitId: briefings.visitId, id: briefings.id })
      .from(briefings).innerJoin(visits, eq(visits.id, briefings.visitId)).where(filter)
      .orderBy(briefings.visitId, desc(briefings.version)).as("latest");
    const rows = await tx.select({ id: visits.id, clientName: visits.clientName, scheduledAt: visits.scheduledAt,
      startedAt: visits.startedAt, caregiverName: user.name,
      assigned: sql<boolean>`${assignments.id} is not null`,
      published: sql<boolean>`${latest.id} is not null`,
      acknowledged: sql<boolean>`${acknowledgments.acceptedAt} is not null`,
      blockingQuestion: sql<boolean>`exists (select 1 from ${questions} where ${questions.assignmentId} = ${assignments.id} and ${questions.resolvedAt} is null)`,
      cutoffMissed: sql<boolean>`exists (select 1 from ${handoffIssues} where ${handoffIssues.visitId} = ${visits.id} and ${handoffIssues.closedAt} is null)`,
    }).from(visits)
      .leftJoin(assignments, and(eq(assignments.visitId, visits.id), isNull(assignments.endedAt)))
      .leftJoin(user, eq(user.id, assignments.caregiverId))
      .leftJoin(latest, eq(latest.visitId, visits.id))
      .leftJoin(acknowledgments, and(eq(acknowledgments.assignmentId, assignments.id),
        eq(acknowledgments.briefingId, latest.id)))
      .where(filter).orderBy(asc(visits.scheduledAt), asc(visits.id));
    return rows.map((row) => ({ ...row, readiness: briefingStatus(row) }));
  });
}

export async function getVisit(actorId: string, visitId: string) {
  return db.transaction(async (tx) => {
    const { visit, role } = await lockVisit(tx, actorId, visitId, false);
    if (role === "caregiver" && (await currentAssignment(tx, visitId))?.caregiverId !== actorId) {
      throw new WorkflowError(404, "Visit not found.");
    }
    const state = await handoff(tx, visitId);
    const [agency] = await tx.select().from(agencies)
      .where(eq(agencies.id, visit.agencyId));
    const [previousBriefing] = state.briefing && state.briefing.version > 1
      ? await tx.select().from(briefings).where(and(eq(briefings.visitId, visitId),
        eq(briefings.version, state.briefing.version - 1)))
      : [];
    const visibleFields = ["arrival", "instructions", "officeContact"] as const;
    const changedFields = previousBriefing && state.briefing
      ? visibleFields.filter((field) => previousBriefing.content[field] !== state.briefing.content[field])
      : [];
    if (role === "caregiver") {
      const briefing = state.briefing;
      return {
        visit, role, timeZone: agency.timeZone, ...state, changedFields,
        briefing: briefing && {
          id: briefing.id, version: briefing.version, publishedAt: briefing.publishedAt,
          content: {
            arrival: briefing.content.arrival, instructions: briefing.content.instructions,
            officeContact: briefing.content.officeContact,
          },
        },
      };
    }
    const assignmentHistory = await tx.select({
      assignment: assignments, caregiverName: user.name,
    }).from(assignments).innerJoin(user, eq(user.id, assignments.caregiverId))
      .where(eq(assignments.visitId, visitId)).orderBy(asc(assignments.assignedAt), asc(assignments.id));
    const timeline = await tx.select().from(activity)
      .where(eq(activity.visitId, visitId)).orderBy(asc(activity.id));
    const [draft] = await tx.select().from(drafts).where(eq(drafts.visitId, visitId));
    const people = await tx.select({ id: user.id, name: user.name }).from(memberships)
      .innerJoin(user, eq(user.id, memberships.userId))
      .where(and(eq(memberships.agencyId, visit.agencyId), eq(memberships.role, "caregiver")))
      .orderBy(asc(user.name));
    const approvedNotes = await tx.select().from(sourceNotes).where(eq(sourceNotes.visitId, visitId))
      .orderBy(desc(sourceNotes.approvedAt), asc(sourceNotes.title));
    const issues = await tx.select().from(handoffIssues).where(eq(handoffIssues.visitId, visitId))
      .orderBy(desc(handoffIssues.openedAt));
    const deliveries = await tx.select({
      id: handoffJobs.id, kind: handoffJobs.kind, dueAt: handoffJobs.dueAt, result: handoffJobs.result,
      attempts: handoffJobs.attempts,
    }).from(handoffJobs).where(and(eq(handoffJobs.visitId, visitId), ne(handoffJobs.kind, "cutoff")))
      .orderBy(desc(handoffJobs.dueAt));
    return { visit, role, timeZone: agency.timeZone, ...state, draft, timeline, assignmentHistory, people,
      approvedNotes, issues, deliveries, briefingAssistantEnabled: agency.simulationEnabled,
      simulationEnabled: agency.simulationEnabled && process.env.ENABLE_SIMULATOR === "true" };
  });
}

export async function assignCaregiver(actorId: string, visitId: string, caregiverId: string | null) {
  return db.transaction(async (tx) => {
    const { visit, role } = await lockVisit(tx, actorId, visitId, true);
    requireRole(role, ["admin", "office"]);
    if (caregiverId !== null) requireRole((await membership(tx, caregiverId, visit.agencyId, true)).role, ["caregiver"]);
    return replaceAssignment(tx, actorId, visit, caregiverId);
  });
}

export async function replaceAssignment(tx: Transaction, actorId: string, visit: typeof visits.$inferSelect, caregiverId: string | null) {
  const visitId = visit.id;
  const previous = await currentAssignment(tx, visitId);
  if ((previous?.caregiverId ?? null) === caregiverId) return previous ?? null;

  if (previous) {
    await tx.update(assignments).set({
      endedAt: new Date(), endReason: caregiverId ? "replaced" : "canceled",
    }).where(eq(assignments.id, previous.id));
  }
  if (caregiverId === null) {
    await record(tx, actorId, visitId, "assignment_canceled", { previousAssignmentId: previous?.id ?? null });
    await syncHandoff(tx, visit, actorId);
    return null;
  }
  const [assignment] = await tx.insert(assignments).values({ visitId, caregiverId }).returning();
  await record(tx, actorId, visitId, previous ? "assignment_replaced" : "assignment_added", {
    assignmentId: assignment.id, caregiverId, previousAssignmentId: previous?.id ?? null,
  });
  await syncHandoff(tx, visit, actorId);
  return assignment;
}

export async function saveDraft(actorId: string, visitId: string, content: BriefingContent) {
  return db.transaction(async (tx) => {
    requireRole((await lockVisit(tx, actorId, visitId, true)).role, ["admin", "office"]);
    await checkEvidence(tx, visitId, content);
    const [draft] = await tx.insert(drafts).values({ visitId, content }).onConflictDoUpdate({
      target: drafts.visitId, set: { content, updatedAt: new Date() },
    }).returning();
    return draft;
  });
}

async function noteSources(tx: Transaction, visitId: string) {
  return tx.select({ title: sourceNotes.title, body: sourceNotes.body }).from(sourceNotes)
    .where(eq(sourceNotes.visitId, visitId)).orderBy(desc(sourceNotes.approvedAt), asc(sourceNotes.title));
}

export async function getBriefingSources(actorId: string, visitId: string) {
  return db.transaction(async (tx) => {
    const { visit, role } = await lockVisit(tx, actorId, visitId, false);
    requireRole(role, ["admin", "office"]);
    const [agency] = await tx.select({ enabled: agencies.simulationEnabled }).from(agencies)
      .where(eq(agencies.id, visit.agencyId));
    if (!agency?.enabled) throw new WorkflowError(404, "The assistant is available for the fictional demo agency.");
    return noteSources(tx, visitId);
  });
}

async function checkEvidence(tx: Transaction, visitId: string, content: BriefingContent) {
  if (content.evidence && !evidenceMatchesNotes(content, await noteSources(tx, visitId))) {
    throw new WorkflowError(409, "The briefing citations changed. Refresh suggestions or verify the affected field manually.");
  }
}

export async function publishBriefing(actorId: string, visitId: string, expectedContent: BriefingContent) {
  return db.transaction(async (tx) => {
    const { visit, role } = await lockVisit(tx, actorId, visitId, true);
    requireRole(role, ["admin", "office"]);
    const [draft] = await tx.select().from(drafts).where(eq(drafts.visitId, visitId));
    const current = await currentBriefing(tx, visitId);
    if (!draft && current && sameBriefing(current.content, expectedContent)) return current;
    if (!draft || !sameBriefing(draft.content, expectedContent)) {
      throw new WorkflowError(409, "The draft changed. Review the current draft before publishing.");
    }
    await checkEvidence(tx, visitId, draft.content);
    const [briefing] = await tx.insert(briefings).values({
      visitId, version: (current?.version ?? 0) + 1, content: draft.content,
    }).returning();
    await tx.delete(drafts).where(eq(drafts.visitId, visitId));
    await record(tx, actorId, visitId, "briefing_published", { briefingId: briefing.id, version: briefing.version });
    await syncHandoff(tx, visit, actorId);
    return briefing;
  });
}

export async function acknowledge(actorId: string, visitId: string, input: {
  assignmentId: string; briefingId: string; clientAt?: Date;
}) {
  return db.transaction(async (tx) => {
    const { visit, role } = await lockVisit(tx, actorId, visitId, true);
    requireRole(role, ["caregiver"]);
    const [submittedAssignment] = await tx.select().from(assignments).where(and(
      eq(assignments.id, input.assignmentId), eq(assignments.visitId, visitId), eq(assignments.caregiverId, actorId),
    ));
    if (!submittedAssignment) throw new WorkflowError(404, "Visit assignment not found.");

    const assignment = await currentAssignment(tx, visitId);
    const briefing = await currentBriefing(tx, visitId);
    const reason = assignment?.id !== input.assignmentId ? "assignment_changed"
      : briefing?.id !== input.briefingId ? "briefing_changed" : null;
    if (reason) {
      await record(tx, actorId, visitId, "acknowledgment_rejected", {
        reason, submittedAssignmentId: input.assignmentId, submittedBriefingId: input.briefingId,
        assignmentId: assignment?.id ?? null, briefingId: briefing?.id ?? null,
      });
      return { accepted: false as const, reason };
    }

    const [inserted] = await tx.insert(acknowledgments).values({
      assignmentId: input.assignmentId, briefingId: input.briefingId,
      acceptedAt: new Date(), clientAt: input.clientAt,
    }).onConflictDoNothing().returning();
    if (inserted) {
      await record(tx, actorId, visitId, "briefing_acknowledged", {
        assignmentId: inserted.assignmentId, briefingId: inserted.briefingId,
      });
      await syncHandoff(tx, visit, actorId);
    }
    return { accepted: true as const, duplicate: !inserted };
  });
}

export async function followUpOnVisit(actorId: string, visitId: string) {
  return db.transaction(async (tx) => {
    const { visit, role } = await lockVisit(tx, actorId, visitId, true);
    requireRole(role, ["admin", "office"]);
    const job = await queueFollowUp(tx, actorId, visit);
    if (!job) throw new WorkflowError(409, "There’s no new caregiver follow-up to send for this handoff.");
    return job;
  });
}

export async function resolveHandoffIssue(actorId: string, visitId: string, issueId: string, note: string) {
  return db.transaction(async (tx) => {
    const { role } = await lockVisit(tx, actorId, visitId, true);
    requireRole(role, ["admin", "office"]);
    const issue = await manuallyResolveIssue(tx, actorId, visitId, issueId, note);
    if (!issue) throw new WorkflowError(404, "Open issue not found.");
    return issue;
  });
}

export async function askQuestion(actorId: string, visitId: string, assignmentId: string, body: string) {
  return db.transaction(async (tx) => {
    requireRole((await lockVisit(tx, actorId, visitId, true)).role, ["caregiver"]);
    const assignment = await currentAssignment(tx, visitId);
    if (assignment?.caregiverId !== actorId || assignment.id !== assignmentId) {
      throw new WorkflowError(404, "Visit assignment not found.");
    }
    const [question] = await tx.insert(questions).values({ assignmentId, body }).returning();
    await record(tx, actorId, visitId, "question_asked", { questionId: question.id, assignmentId });
    return question;
  });
}

export async function resolveQuestion(actorId: string, visitId: string, questionId: string, answer: string) {
  return db.transaction(async (tx) => {
    requireRole((await lockVisit(tx, actorId, visitId, true)).role, ["office", "admin"]);
    const assignment = await currentAssignment(tx, visitId);
    if (!assignment) throw new WorkflowError(404, "Question not found.");
    const [question] = await tx.update(questions).set({ answer, resolvedAt: new Date() }).where(and(
      eq(questions.id, questionId), eq(questions.assignmentId, assignment.id), isNull(questions.resolvedAt),
    )).returning();
    if (!question) throw new WorkflowError(404, "Open question not found.");
    await record(tx, actorId, visitId, "question_resolved", { questionId, assignmentId: assignment.id });
    return question;
  });
}
