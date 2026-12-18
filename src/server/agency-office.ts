import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../db";
import { acknowledgments, activity, agencies, assignments, briefings, handoffIssues, handoffJobs, memberships, user, visits } from "../db/schema";
import { membership, requireRole, WorkflowError } from "./workflow";

type Role = typeof memberships.$inferSelect.role;

export async function agencySettings(actorId: string, agencyId: string) {
  return db.transaction(async (tx) => {
    requireRole((await membership(tx, actorId, agencyId)).role, ["admin"]);
    const [agency] = await tx.select().from(agencies).where(eq(agencies.id, agencyId));
    const members = await tx.select({ id: user.id, name: user.name, email: user.email, role: memberships.role })
      .from(memberships).innerJoin(user, eq(memberships.userId, user.id))
      .where(eq(memberships.agencyId, agencyId)).orderBy(asc(user.name));
    return { agency, members };
  });
}

export async function changeAgencyRole(actorId: string, agencyId: string, userId: string, role: Role) {
  return db.transaction(async (tx) => {
    await membership(tx, actorId, agencyId);
    await tx.select({ id: agencies.id }).from(agencies).where(eq(agencies.id, agencyId)).for("no key update");
    requireRole((await membership(tx, actorId, agencyId)).role, ["admin"]);
    const [member] = await tx.select().from(memberships).where(and(
      eq(memberships.agencyId, agencyId), eq(memberships.userId, userId),
    )).for("update");
    if (!member) throw new WorkflowError(404, "Agency member not found.");
    if (member.role === role) return member;
    if (member.role === "admin") {
      const admins = await tx.$count(memberships, and(eq(memberships.agencyId, agencyId), eq(memberships.role, "admin")));
      if (admins === 1) throw new WorkflowError(409, "Keep at least one agency admin.");
    }
    if (member.role === "caregiver") {
      const [assigned] = await tx.select({ id: assignments.id }).from(assignments)
        .innerJoin(visits, eq(visits.id, assignments.visitId))
        .where(and(eq(visits.agencyId, agencyId), eq(assignments.caregiverId, userId),
          isNull(assignments.endedAt), isNull(visits.startedAt))).limit(1);
      if (assigned) throw new WorkflowError(409, "Reassign this caregiver’s open visits before changing their role.");
    }
    const [updated] = await tx.update(memberships).set({ role }).where(and(
      eq(memberships.agencyId, agencyId), eq(memberships.userId, userId),
    )).returning();
    return updated;
  });
}

export async function handoffReport(actorId: string, agencyId: string, from: string, through: string, now = new Date()) {
  return db.transaction(async (tx) => {
    requireRole((await membership(tx, actorId, agencyId)).role, ["admin", "office"]);
    const [agency] = await tx.select().from(agencies).where(eq(agencies.id, agencyId));
    const range = and(eq(visits.agencyId, agencyId), eq(visits.isFirstVisit, true),
      sql`(${visits.scheduledAt} at time zone ${agency.timeZone})::date between ${from}::date and ${through}::date`);
    const latest = tx.selectDistinctOn([briefings.visitId], { visitId: briefings.visitId, id: briefings.id })
      .from(briefings).innerJoin(visits, eq(visits.id, briefings.visitId)).where(range)
      .orderBy(briefings.visitId, desc(briefings.version)).as("report_briefing");
    // Match the persisted cutoff for the current handoff, including its schedule revision. Older visits can predate the worker.
    const cutoff = sql<number>`extract(epoch from coalesce((
      select ${handoffJobs.dueAt} from ${handoffJobs}
      where ${handoffJobs.visitId} = ${visits.id} and ${handoffJobs.kind} = 'cutoff'
        and split_part(${handoffJobs.handoffKey}, ':', 1) = coalesce(${assignments.id}::text, '-')
        and split_part(${handoffJobs.handoffKey}, ':', 2) = coalesce(${latest.id}::text, '-')
        and split_part(${handoffJobs.handoffKey}, ':', 3) = ${visits.timingRevision}::text
      order by ${handoffJobs.dueAt} desc limit 1
    ), ${visits.scheduledAt} - ${agency.cutoffMinutes} * interval '1 minute')) * 1000`.mapWith(Number);
    const rows = await tx.select({
      id: visits.id, clientName: visits.clientName, scheduledAt: visits.scheduledAt,
      acceptedAt: acknowledgments.acceptedAt, cutoff,
      officeFollowUp: sql<boolean>`exists (
        select 1 from ${activity} where ${activity.visitId} = ${visits.id} and ${activity.type} = 'office_follow_up'
      )`,
      cutoffIssue: sql<boolean>`exists (select 1 from ${handoffIssues} where ${handoffIssues.visitId} = ${visits.id})`,
    }).from(visits)
      .leftJoin(assignments, and(eq(assignments.visitId, visits.id), isNull(assignments.endedAt)))
      .leftJoin(latest, eq(latest.visitId, visits.id))
      .leftJoin(acknowledgments, and(eq(acknowledgments.assignmentId, assignments.id), eq(acknowledgments.briefingId, latest.id)))
      .where(range).orderBy(asc(visits.scheduledAt), asc(visits.id));
    const details = rows.map((row) => ({
      ...row,
      onTime: row.cutoff <= now.valueOf() ? !!row.acceptedAt && row.acceptedAt.valueOf() <= row.cutoff : null,
      neededFollowUp: row.officeFollowUp || row.cutoffIssue,
    }));
    return {
      agency, details,
      total: details.length,
      eligible: details.filter((row) => row.onTime !== null).length,
      onTime: details.filter((row) => row.onTime === true).length,
      followUp: details.filter((row) => row.neededFollowUp).length,
    };
  });
}
