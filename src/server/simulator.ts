import { and, asc, eq, lt } from "drizzle-orm";
import { db, type Transaction } from "../db";
import {
  agencies, assignments, memberships, providerCursors, providerEvents, providerRecords, sourceNotes, visits,
} from "../db/schema";
import { claimJob, processClaim, syncHandoff } from "./handoff-jobs";
import { snapshotInput, type ProviderSnapshot } from "./provider-input";
import { replayVisit } from "./replay";
import { record } from "./visit-state";
import { acknowledge, getVisit, lockVisit, replaceAssignment, requireRole, WorkflowError } from "./workflow";

async function simulationVisit(tx: Transaction, actorId: string, visitId: string, forWrite = true) {
  if (process.env.ENABLE_SIMULATOR !== "true") throw new WorkflowError(404, "Simulator unavailable.");
  const { visit, role } = await lockVisit(tx, actorId, visitId, forWrite);
  requireRole(role, ["office", "admin"]);
  const [agency] = await tx.select({ enabled: agencies.simulationEnabled }).from(agencies)
    .where(eq(agencies.id, visit.agencyId));
  if (!agency?.enabled) throw new WorkflowError(404, "Simulator unavailable for this agency.");
  return visit;
}

function streamKeys(visitId: string, stream: ProviderSnapshot["stream"]) {
  return {
    source: and(eq(providerRecords.visitId, visitId), eq(providerRecords.stream, stream)),
    cursor: and(eq(providerCursors.visitId, visitId), eq(providerCursors.stream, stream)),
  };
}

export async function stageSource(actorId: string, visitId: string, revision: number, snapshot: ProviderSnapshot) {
  return db.transaction(async (tx) => {
    await simulationVisit(tx, actorId, visitId);
    await tx.insert(providerRecords).values({ visitId, stream: snapshot.stream, revision, payload: snapshot })
      .onConflictDoUpdate({
        target: [providerRecords.visitId, providerRecords.stream], set: { revision, payload: snapshot },
        setWhere: lt(providerRecords.revision, revision),
      });
    const [source] = await tx.select().from(providerRecords).where(streamKeys(visitId, snapshot.stream).source);
    return source;
  });
}

export async function deliverProviderEvent(actorId: string, visitId: string, input: {
  eventId: string; revision: number | null; snapshot: ProviderSnapshot;
}) {
  return db.transaction(async (tx) => {
    const visit = await simulationVisit(tx, actorId, visitId);
    const { stream } = input.snapshot;
    const [received] = await tx.insert(providerEvents).values({
      visitId, stream, eventId: input.eventId, revision: input.revision, payload: input.snapshot,
    }).onConflictDoNothing().returning();
    if (!received) {
      await record(tx, actorId, visitId, "provider_event_ignored", { stream, eventId: input.eventId, reason: "duplicate" });
      return { outcome: "duplicate" as const };
    }

    const keys = streamKeys(visitId, stream);
    const [cursor] = await tx.select().from(providerCursors).where(keys.cursor);
    const [currentSource] = input.revision === null
      ? await tx.select().from(providerRecords).where(keys.source) : [];
    const revision = input.revision ?? currentSource?.revision;
    const finish = async (outcome: NonNullable<typeof providerEvents.$inferSelect.outcome>) => {
      await tx.update(providerEvents).set({ outcome }).where(and(eq(providerEvents.visitId, visitId),
        eq(providerEvents.stream, stream), eq(providerEvents.eventId, input.eventId)));
      if (outcome !== "applied" && outcome !== "reconciled") {
        await record(tx, actorId, visitId, "provider_event_ignored", {
          stream, eventId: input.eventId, reason: outcome, revision: revision ?? null,
        });
      }
      return { outcome, revision };
    };

    if (revision === undefined) return finish("source_missing");
    if (cursor && revision <= cursor.revision) return finish(revision === cursor.revision ? "unchanged" : "stale");
    const snapshot = currentSource ? snapshotInput.parse(currentSource.payload) : input.snapshot;
    switch (snapshot.stream) {
      case "schedule": {
        const scheduledAt = new Date(snapshot.scheduledAt);
        const [updated] = await tx.update(visits).set({
          clientName: snapshot.clientName, scheduledAt,
          timingRevision: visit.timingRevision + Number(scheduledAt.valueOf() !== visit.scheduledAt.valueOf()),
        }).where(eq(visits.id, visitId)).returning();
        await record(tx, actorId, visitId, "schedule_updated", { stream, revision, scheduledAt: snapshot.scheduledAt });
        await syncHandoff(tx, updated, actorId);
        break;
      }
      case "assignment": {
        if (snapshot.caregiverId) {
          const [person] = await tx.select({ role: memberships.role }).from(memberships).where(and(
            eq(memberships.agencyId, visit.agencyId), eq(memberships.userId, snapshot.caregiverId),
          )).for("share");
          if (person?.role !== "caregiver") return finish("invalid_assignment");
        }
        await replaceAssignment(tx, actorId, visit, snapshot.caregiverId);
        break;
      }
      case "notes":
        await tx.delete(sourceNotes).where(eq(sourceNotes.visitId, visitId));
        if (snapshot.notes.length) await tx.insert(sourceNotes).values(snapshot.notes.map((note) => ({ ...note, visitId })));
        await record(tx, actorId, visitId, "source_notes_updated", { stream, revision, count: snapshot.notes.length });
        break;
      case "attendance": {
        const startedAt = snapshot.startedAt ? new Date(snapshot.startedAt) : null;
        const [updated] = await tx.update(visits).set({ startedAt }).where(eq(visits.id, visitId)).returning();
        await record(tx, actorId, visitId, "attendance_updated", { stream, revision, startedAt: startedAt?.toISOString() ?? null });
        await syncHandoff(tx, updated, actorId);
        break;
      }
    }
    await tx.insert(providerCursors).values({ visitId, stream, revision }).onConflictDoUpdate({
      target: [providerCursors.visitId, providerCursors.stream], set: { revision },
    });
    return finish(input.revision === null ? "reconciled" : "applied");
  });
}

export async function submitOfflineFixture(actorId: string, visitId: string, input: {
  assignmentId: string; briefingId: string; clientAt: string;
}) {
  const caregiverId = await db.transaction(async (tx) => {
    await simulationVisit(tx, actorId, visitId, false);
    const [assignment] = await tx.select({ caregiverId: assignments.caregiverId }).from(assignments)
      .where(and(eq(assignments.visitId, visitId), eq(assignments.id, input.assignmentId)));
    if (!assignment) throw new WorkflowError(404, "Fixture assignment not found.");
    return assignment.caregiverId;
  });
  return acknowledge(caregiverId, visitId, { ...input, clientAt: new Date(input.clientAt) });
}

export async function processDueDemoJobs(actorId: string, visitId: string) {
  await db.transaction((tx) => simulationVisit(tx, actorId, visitId, false));
  const dueBy = new Date();
  let processed = 0;
  for (; processed < 10; processed++) {
    const claim = await claimJob(dueBy, 30_000, visitId);
    if (!claim) break;
    await processClaim(claim, new Date());
  }
  return { processed };
}

export async function inspectSimulation(actorId: string, visitId: string) {
  const provider = await db.transaction(async (tx) => {
    await simulationVisit(tx, actorId, visitId, false);
    const sources = await tx.select().from(providerRecords).where(eq(providerRecords.visitId, visitId));
    const receipts = await tx.select().from(providerEvents).where(eq(providerEvents.visitId, visitId))
      .orderBy(asc(providerEvents.receivedAt), asc(providerEvents.eventId));
    return { sources, receipts };
  });
  const data = await getVisit(actorId, visitId);
  if (!("issues" in data)) throw new WorkflowError(404, "Simulator unavailable.");
  // Read the office snapshot and its ordered timeline together so replay compares the same committed state.
  const replay = replayVisit(data.timeline);
  const live = {
    assignmentId: data.assignment?.id ?? null, briefingId: data.briefing?.id ?? null,
    startedAt: data.visit.startedAt?.toISOString() ?? null,
    issueIds: data.issues.filter((issue) => !issue.closedAt).map((issue) => issue.id).sort(), readiness: data.readiness,
  };
  return { visit: data.visit, timeZone: data.timeZone, people: data.people, timeline: data.timeline,
    assignmentId: live.assignmentId, briefingId: live.briefingId, live, replay, matches: JSON.stringify(live) === JSON.stringify(replay), ...provider };
}
