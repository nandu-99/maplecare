import { randomUUID } from "node:crypto";
import { and, asc, eq, gt, isNull, lte, ne, or, sql } from "drizzle-orm";
import { db, type Transaction } from "../db";
import { acknowledgments, agencies, handoffIssues, handoffJobs, notificationAttempts, visits } from "../db/schema";
import { currentAssignment, currentBriefing, record } from "./visit-state";

type Visit = typeof visits.$inferSelect;
type Claimed = { id: string; visitId: string; token: string };
const minute = 60_000;
const maxAttempts = 3;

async function currentHandoff(tx: Transaction, visit: Visit) {
  const [agency] = await tx.select().from(agencies).where(eq(agencies.id, visit.agencyId));
  const assignment = await currentAssignment(tx, visit.id);
  const briefing = await currentBriefing(tx, visit.id);
  const [ack] = assignment && briefing ? await tx.select({ acceptedAt: acknowledgments.acceptedAt })
    .from(acknowledgments).where(and(eq(acknowledgments.assignmentId, assignment.id),
      eq(acknowledgments.briefingId, briefing.id))) : [];
  const handoffKey = [
    assignment?.id ?? "-", briefing?.id ?? "-", visit.timingRevision, visit.scheduledAt.valueOf(), agency.cutoffMinutes,
  ].join(":");
  return {
    assignment, briefing, ack, handoffKey, recipient: agency.escalationRecipient ?? "Office team",
    cutoffAt: new Date(visit.scheduledAt.valueOf() - agency.cutoffMinutes * minute),
    reminderAt: new Date(visit.scheduledAt.valueOf() - agency.reminderMinutes * minute),
  };
}

export async function syncHandoff(tx: Transaction, visit: Visit, actorId: string | null) {
  if (!visit.isFirstVisit) return;
  const state = await currentHandoff(tx, visit);
  const open = and(eq(handoffIssues.visitId, visit.id), isNull(handoffIssues.closedAt));
  const superseded = await tx.update(handoffIssues).set({ closedAt: new Date(), resolution: "superseded" })
    .where(and(open, ne(handoffIssues.handoffKey, state.handoffKey))).returning({ id: handoffIssues.id });
  for (const issue of superseded) await record(tx, actorId, visit.id, "issue_closed", { issueId: issue.id, reason: "superseded" });

  if (state.ack) {
    const resolved = await tx.update(handoffIssues).set({ closedAt: new Date(), resolution: "acknowledged" })
      .where(and(open, eq(handoffIssues.handoffKey, state.handoffKey))).returning({ id: handoffIssues.id });
    for (const issue of resolved) await record(tx, actorId, visit.id, "issue_closed", { issueId: issue.id, reason: "acknowledged" });
    return;
  }
  const identity = { visitId: visit.id, handoffKey: state.handoffKey };
  await tx.insert(handoffJobs).values({ ...identity, kind: "cutoff", dueAt: state.cutoffAt }).onConflictDoNothing();
  if (state.assignment && state.briefing && !visit.startedAt) {
    await tx.insert(handoffJobs).values({ ...identity, kind: "reminder", dueAt: state.reminderAt })
      .onConflictDoUpdate({
        target: [handoffJobs.visitId, handoffJobs.handoffKey, handoffJobs.kind],
        set: { dueAt: state.reminderAt },
        setWhere: and(eq(handoffJobs.attempts, 0), isNull(handoffJobs.finishedAt)),
      });
  }
}

export async function manuallyResolveIssue(tx: Transaction, actorId: string, visitId: string, issueId: string, note: string) {
  const [closed] = await tx.update(handoffIssues).set({
    closedAt: new Date(), resolution: "office_resolved", resolutionNote: note,
  }).where(and(eq(handoffIssues.visitId, visitId), eq(handoffIssues.id, issueId), isNull(handoffIssues.closedAt))).returning();
  if (closed) await record(tx, actorId, visitId, "issue_closed", { issueId, reason: "office_resolved" });
  return closed;
}

export async function queueFollowUp(tx: Transaction, actorId: string, visit: Visit) {
  const state = await currentHandoff(tx, visit);
  if (!state.assignment || !state.briefing || state.ack || visit.startedAt) return undefined;
  const [job] = await tx.insert(handoffJobs).values({
    visitId: visit.id, handoffKey: state.handoffKey, kind: "follow_up", dueAt: new Date(),
  }).onConflictDoNothing().returning();
  if (job) await record(tx, actorId, visit.id, "office_follow_up", { jobId: job.id });
  return job;
}

export async function claimJob(now = new Date(), leaseMs = 30_000, visitId?: string): Promise<Claimed | undefined> {
  return db.transaction(async (tx) => {
    const [job] = await tx.select().from(handoffJobs)
      .where(and(visitId ? eq(handoffJobs.visitId, visitId) : undefined,
        isNull(handoffJobs.finishedAt), lte(handoffJobs.dueAt, now),
        or(isNull(handoffJobs.leaseUntil), lte(handoffJobs.leaseUntil, now))))
      .orderBy(asc(handoffJobs.dueAt), asc(handoffJobs.id)).limit(1).for("update", { skipLocked: true });
    if (!job) return;
    const token = randomUUID();
    await tx.update(handoffJobs).set({ leaseToken: token, leaseUntil: new Date(now.valueOf() + leaseMs) })
      .where(eq(handoffJobs.id, job.id));
    return { id: job.id, visitId: job.visitId, token };
  });
}

export async function processClaim(claim: Claimed, now = new Date(), failFirstAttempts = 0) {
  return db.transaction(async (tx) => {
    // Workflow mutations already serialize on the visit. Claiming releases its job lock before this point.
    const [visit] = await tx.select().from(visits).where(eq(visits.id, claim.visitId)).for("update");
    const [job] = await tx.select().from(handoffJobs).where(and(eq(handoffJobs.id, claim.id),
      eq(handoffJobs.leaseToken, claim.token), isNull(handoffJobs.finishedAt))).for("update");
    if (!visit || !job || !job.leaseUntil || job.leaseUntil <= now) return "lease_lost";
    if (job.dueAt > now) {
      await tx.update(handoffJobs).set({ leaseToken: null, leaseUntil: null }).where(eq(handoffJobs.id, job.id));
      return "rescheduled";
    }
    const done = async (result: NonNullable<typeof handoffJobs.$inferSelect.result>) => {
      await tx.update(handoffJobs).set({ result, finishedAt: now, leaseToken: null, leaseUntil: null })
        .where(eq(handoffJobs.id, job.id));
      return result;
    };
    const state = await currentHandoff(tx, visit);
    if (job.handoffKey !== state.handoffKey || state.ack) {
      if (job.kind !== "cutoff") await record(tx, null, visit.id, "reminder_skipped", {
        jobId: job.id, reason: state.ack && job.handoffKey === state.handoffKey ? "already_acknowledged" : "handoff_changed",
      });
      if (job.handoffKey !== state.handoffKey) await syncHandoff(tx, visit, null);
      return done("skipped");
    }
    if (job.kind === "cutoff") {
      const reason = !state.assignment ? "needs_coverage" : !state.briefing ? "briefing_required" : "acknowledgment_pending";
      const [issue] = await tx.insert(handoffIssues).values({
        visitId: visit.id, handoffKey: job.handoffKey, recipient: state.recipient, reason, openedAt: now,
      }).onConflictDoNothing().returning({ id: handoffIssues.id });
      if (issue) await record(tx, null, visit.id, "issue_opened", { issueId: issue.id, reason });
      return done(issue ? "opened" : "skipped");
    }
    if (!state.assignment || !state.briefing || visit.startedAt || now >= visit.scheduledAt ||
      (job.kind === "reminder" && now >= state.cutoffAt)) {
      await record(tx, null, visit.id, "reminder_skipped", { jobId: job.id, reason: "notification_window_closed" });
      return done("skipped");
    }

    // The simulator delivers by inserting an attempt. A unique database index makes successful delivery idempotent.
    const attempt = job.attempts + 1;
    const delivered = attempt > failFirstAttempts;
    await tx.insert(notificationAttempts).values({
      jobId: job.id, attempt, recipient: state.assignment.caregiverId,
      outcome: delivered ? "delivered" : "failed", attemptedAt: now,
    });
    await tx.update(handoffJobs).set({ attempts: attempt }).where(eq(handoffJobs.id, job.id));
    await record(tx, null, visit.id, delivered ? "reminder_delivered" : "reminder_failed", { jobId: job.id, attempt });
    if (delivered || attempt >= maxAttempts) return done(delivered ? "delivered" : "failed");
    await tx.update(handoffJobs).set({
      dueAt: new Date(now.valueOf() + 5_000 * 2 ** (attempt - 1)), leaseUntil: null, leaseToken: null,
    }).where(eq(handoffJobs.id, job.id));
    return "retry";
  });
}

export async function configureHandoffPolicy(tx: Transaction, agencyId: string, actorId: string, config: {
  cutoffMinutes: number; reminderMinutes: number; escalationRecipient: string | null; timeZone?: string;
}) {
  const [previous] = await tx.select({ cutoffMinutes: agencies.cutoffMinutes }).from(agencies)
    .where(eq(agencies.id, agencyId)).for("no key update");
  const [agency] = await tx.update(agencies).set(config).where(eq(agencies.id, agencyId)).returning();
  const scheduled = await tx.select().from(visits).where(and(eq(visits.agencyId, agencyId),
    eq(visits.isFirstVisit, true), gt(visits.scheduledAt, new Date()))).orderBy(asc(visits.id)).for("update");
  for (const visit of scheduled) {
    if (previous.cutoffMinutes === config.cutoffMinutes) {
      await syncHandoff(tx, visit, actorId);
    } else {
      const [updated] = await tx.update(visits).set({ timingRevision: sql`${visits.timingRevision} + 1` })
        .where(eq(visits.id, visit.id)).returning();
      await syncHandoff(tx, updated, actorId);
    }
  }
  return agency;
}
