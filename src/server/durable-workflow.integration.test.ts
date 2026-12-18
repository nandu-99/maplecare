import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

describe.skipIf(!process.env.DATABASE_TEST_URL)("simulated providers and durable handoffs", () => {
  let database: typeof import("../db");
  let schema: typeof import("../db/schema");
  let workflows: typeof import("./workflow");
  let simulator: typeof import("./simulator");
  let jobs: typeof import("./handoff-jobs");
  let office: typeof import("./agency-office");
  const agencyId = randomUUID();
  const actor = randomUUID();
  const maya = randomUUID();
  const jordan = randomUUID();
  const scheduledAt = new Date("2031-03-09T16:00:00.000Z");
  const before = (minutes: number) => new Date(scheduledAt.valueOf() - minutes * 60_000);
  const briefingContent = { arrival: "Front door", instructions: "Check the routine", officeContact: "Call the office", sources: [] };

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.DATABASE_TEST_URL;
    process.env.ENABLE_SIMULATOR = "true";
    database = await import("../db");
    schema = await import("../db/schema");
    workflows = await import("./workflow");
    simulator = await import("./simulator");
    jobs = await import("./handoff-jobs");
    office = await import("./agency-office");
    await database.db.insert(schema.user).values([actor, maya, jordan].map((id) => ({
      id, name: id, email: `${id}@example.test`,
    })));
    await database.db.insert(schema.agencies).values({
      id: agencyId, name: "Fictional agency", timeZone: "America/Los_Angeles", simulationEnabled: true,
    });
    await database.db.insert(schema.memberships).values([
      { agencyId, userId: actor, role: "admin" },
      { agencyId, userId: maya, role: "caregiver" },
      { agencyId, userId: jordan, role: "caregiver" },
    ]);
  });

  afterAll(async () => { await database?.pool.end(); });

  async function fixture() {
    const visit = await workflows.scheduleVisit(actor, agencyId, { clientName: "Eleanor P.", isFirstVisit: true, scheduledAt });
    const assignment = (await workflows.assignCaregiver(actor, visit.id, maya))!;
    await workflows.saveDraft(actor, visit.id, briefingContent);
    const briefing = await workflows.publishBriefing(actor, visit.id, briefingContent);
    return { visit, assignment, briefing };
  }

  async function simulateUntil(visitId: string, at: Date, failures = 0) {
    const results: string[] = [];
    for (let i = 0; i < 20; i++) {
      const claim = await jobs.claimJob(at, 30_000, visitId);
      if (!claim) return results;
      results.push(await jobs.processClaim(claim, at, failures));
    }
    throw new Error("Expected fixture job queue to drain.");
  }

  it("deduplicates deliveries, ignores older revisions, reconciles authoritative state, and replays without side effects", async () => {
    const { visit, assignment, briefing } = await fixture();
    const replace = { eventId: "replacement", revision: 2, snapshot: { stream: "assignment", caregiverId: jordan } } as const;
    await expect(simulator.deliverProviderEvent(actor, visit.id, replace)).resolves.toMatchObject({ outcome: "applied" });
    await expect(simulator.deliverProviderEvent(actor, visit.id, replace)).resolves.toMatchObject({ outcome: "duplicate" });
    const old = { eventId: "old", revision: 1, snapshot: { stream: "assignment", caregiverId: maya } } as const;
    await expect(simulator.deliverProviderEvent(actor, visit.id, old)).resolves.toMatchObject({ outcome: "stale" });
    await simulator.stageSource(actor, visit.id, 3, replace.snapshot);
    await simulator.stageSource(actor, visit.id, 1, old.snapshot);
    await expect(simulator.deliverProviderEvent(actor, visit.id, { ...old, eventId: "missing", revision: null }))
      .resolves.toMatchObject({ outcome: "reconciled", revision: 3 });
    await expect(simulator.deliverProviderEvent(actor, visit.id, {
      eventId: "unknown-notes", revision: null, snapshot: { stream: "notes", notes: [] },
    })).resolves.toMatchObject({ outcome: "source_missing" });
    await simulator.deliverProviderEvent(actor, visit.id, {
      eventId: "reschedule", revision: 1, snapshot: { stream: "schedule", scheduledAt: scheduledAt.toISOString(), clientName: "Eleanor R." },
    });
    await simulator.deliverProviderEvent(actor, visit.id, {
      eventId: "approved-note", revision: 1, snapshot: { stream: "notes", notes: [{ title: "Access", body: "Use the side door." }] },
    });
    await simulator.deliverProviderEvent(actor, visit.id, {
      eventId: "visit-started", revision: 1, snapshot: { stream: "attendance", startedAt: scheduledAt.toISOString() },
    });
    await expect(simulator.submitOfflineFixture(actor, visit.id, {
      assignmentId: assignment.id, briefingId: briefing.id, clientAt: before(40).toISOString(),
    })).resolves.toEqual({ accepted: false, reason: "assignment_changed" });
    const beforeReplay = await database.db.select().from(schema.notificationAttempts);
    const inspect = await simulator.inspectSimulation(actor, visit.id);
    expect(inspect.matches).toBe(true);
    expect(inspect.replay).toMatchObject({ readiness: "acknowledgment_pending", startedAt: scheduledAt.toISOString() });
    expect(inspect.receipts.map(({ outcome }) => outcome)).toContain("stale");
    expect(await database.db.select().from(schema.notificationAttempts)).toEqual(beforeReplay);
    const state = await workflows.getVisit(actor, visit.id);
    expect(state.assignment.caregiverId).toBe(jordan);
    expect(state.visit.clientName).toBe("Eleanor R.");
    expect("approvedNotes" in state && state.approvedNotes).toMatchObject([{ title: "Access", body: "Use the side door." }]);
    await expect(simulator.inspectSimulation(maya, visit.id)).rejects.toMatchObject({ status: 403 });
  });

  it("recovers expired leases, suppresses old jobs, retries delivery, and opens and closes one cutoff issue", async () => {
    await workflows.setHandoffPolicy(actor, agencyId, { reminderMinutes: 30, cutoffMinutes: 15, escalationRecipient: "On-call office" });
    const { visit, briefing } = await fixture();
    const time = before(30);
    const original = (await jobs.claimJob(time, 200, visit.id))!;
    expect(original).toBeDefined();
    expect(await jobs.claimJob(time, 200, visit.id)).toBeUndefined();
    await workflows.assignCaregiver(actor, visit.id, jordan);
    const afterCrash = new Date(time.valueOf() + 500);
    const recovered = await simulateUntil(visit.id, afterCrash, 1);
    expect(recovered).toContain("skipped");
    expect(recovered).toContain("retry");
    expect(await jobs.processClaim(original, afterCrash)).toBe("lease_lost");
    expect(await simulateUntil(visit.id, new Date(afterCrash.valueOf() + 5_000), 1)).toContain("delivered");
    const deliveries = await database.db.select({ recipient: schema.notificationAttempts.recipient, outcome: schema.notificationAttempts.outcome })
      .from(schema.notificationAttempts).innerJoin(schema.handoffJobs, eq(schema.handoffJobs.id, schema.notificationAttempts.jobId))
      .where(eq(schema.handoffJobs.visitId, visit.id));
    expect(deliveries).toEqual(expect.arrayContaining([
      { recipient: jordan, outcome: "failed" }, { recipient: jordan, outcome: "delivered" },
    ]));
    expect(deliveries).toHaveLength(2);
    expect(await simulateUntil(visit.id, before(15))).toContain("opened");
    expect(await simulateUntil(visit.id, before(15))).toEqual([]);
    const pending = await workflows.getVisit(actor, visit.id);
    expect("issues" in pending && pending.issues).toMatchObject([{ recipient: "On-call office", closedAt: null }]);
    expect((await workflows.listVisits(actor, agencyId)).find((row) => row.id === visit.id)?.cutoffMissed).toBe(true);
    await workflows.acknowledge(jordan, visit.id, { assignmentId: pending.assignment.id, briefingId: briefing.id });
    const closed = await workflows.getVisit(actor, visit.id);
    expect("issues" in closed && closed.issues).toMatchObject([{ resolution: "acknowledged" }]);
    expect((await simulator.inspectSimulation(actor, visit.id)).matches).toBe(true);
  });

  it("supersedes old issues and supports office resolution without changing readiness", async () => {
    const { visit } = await fixture();
    await simulateUntil(visit.id, before(15));
    await workflows.assignCaregiver(actor, visit.id, jordan);
    await simulateUntil(visit.id, before(15));
    const [issue] = await database.db.select().from(schema.handoffIssues).where(and(
      eq(schema.handoffIssues.visitId, visit.id), eq(schema.handoffIssues.recipient, "On-call office"),
      eq(schema.handoffIssues.reason, "acknowledgment_pending"),
    )).then((rows) => rows.filter((row) => !row.closedAt));
    expect(issue).toBeDefined();
    const followUp = await workflows.followUpOnVisit(actor, visit.id);
    await expect(workflows.followUpOnVisit(actor, visit.id)).rejects.toMatchObject({ status: 409 });
    expect(followUp.kind).toBe("follow_up");
    await workflows.resolveHandoffIssue(actor, visit.id, issue.id, "Called and recorded a callback.");
    const state = await workflows.getVisit(actor, visit.id);
    expect(state.readiness).toBe("acknowledgment_pending");
    expect("issues" in state && state.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ resolution: "superseded" }), expect.objectContaining({ resolution: "office_resolved" }),
    ]));
    expect((await simulator.inspectSimulation(actor, visit.id)).replay.issueIds).toEqual([]);
  });

  it("requires current approved evidence at save and publish", async () => {
    const { visit, briefing } = await fixture();
    await expect(workflows.getBriefingSources(maya, visit.id)).rejects.toMatchObject({ status: 403 });
    const cited = {
      ...briefingContent, arrival: "Use the side door.", sources: ["Access"],
      evidence: { arrival: [{ title: "Access", quote: "Use the side door." }] },
    };
    await expect(workflows.saveDraft(actor, visit.id, cited)).rejects.toMatchObject({ status: 409 });
    await simulator.deliverProviderEvent(actor, visit.id, {
      eventId: "approved-access", revision: 1, snapshot: { stream: "notes", notes: [
        { title: "Access", body: "Arrival: Use the side door." },
      ] },
    });
    await workflows.saveDraft(actor, visit.id, cited);
    await simulator.deliverProviderEvent(actor, visit.id, {
      eventId: "revised-access", revision: 2, snapshot: { stream: "notes", notes: [
        { title: "Access", body: "Arrival: Use the courtyard door." },
      ] },
    });
    await expect(workflows.publishBriefing(actor, visit.id, cited)).rejects.toMatchObject({ status: 409 });
    expect((await workflows.getVisit(maya, visit.id)).briefing?.id).toBe(briefing.id);
    const manual = { ...briefingContent, arrival: "Use the courtyard door.", sources: ["Access"] };
    await workflows.saveDraft(actor, visit.id, manual);
    await expect(workflows.publishBriefing(actor, visit.id, manual)).resolves.toMatchObject({ version: 2 });
  });

  it("reports auditable handoff totals and scopes settings and role changes to one agency", async () => {
    const other = randomUUID();
    await database.db.insert(schema.agencies).values({ id: other, name: "Other office", timeZone: "America/New_York" });
    await database.db.insert(schema.memberships).values({ agencyId: other, userId: actor, role: "admin" });
    await workflows.setHandoffPolicy(actor, agencyId, {
      timeZone: "America/Los_Angeles", reminderMinutes: 35, cutoffMinutes: 20, escalationRecipient: "Weekend office",
    });
    const own = await office.agencySettings(actor, agencyId);
    const neighbor = await office.agencySettings(actor, other);
    expect(own.agency).toMatchObject({ cutoffMinutes: 20, escalationRecipient: "Weekend office" });
    expect(neighbor.agency).toMatchObject({ cutoffMinutes: 15, escalationRecipient: null, timeZone: "America/New_York" });
    await expect(office.changeAgencyRole(actor, other, maya, "office")).rejects.toMatchObject({ status: 404 });
    await expect(office.changeAgencyRole(actor, agencyId, actor, "office")).rejects.toMatchObject({ status: 409 });

    const at = new Date("2031-04-10T06:30:00Z");
    const makeVisit = (id: string, clientName: string) =>
      workflows.scheduleVisit(actor, id, { clientName, scheduledAt: at, isFirstVisit: true });
    const signed = await makeVisit(agencyId, "Acknowledged visit");
    const uncovered = await makeVisit(agencyId, "Uncovered visit");
    await makeVisit(other, "Other agency visit");
    const signedAssignment = (await workflows.assignCaregiver(actor, signed.id, maya))!;
    await workflows.saveDraft(actor, signed.id, briefingContent);
    const briefing = await workflows.publishBriefing(actor, signed.id, briefingContent);
    const ack = { assignmentId: signedAssignment.id, briefingId: briefing.id };
    await workflows.acknowledge(maya, signed.id, ack);
    await expect(office.changeAgencyRole(actor, agencyId, maya, "office")).rejects.toMatchObject({ status: 409 });
    await simulateUntil(uncovered.id, new Date(at.valueOf() - 20 * 60_000));
    const report = await office.handoffReport(actor, agencyId, "2031-04-09", "2031-04-09", at);
    expect(report).toMatchObject({ total: 2, eligible: 2, onTime: 1, followUp: 1 });
    expect(report.details).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: signed.id, onTime: true, neededFollowUp: false }),
      expect.objectContaining({ id: uncovered.id, onTime: false, neededFollowUp: true }),
    ]));
    expect((await office.handoffReport(actor, other, "2031-04-09", "2031-04-09", at)).total).toBe(0);
    expect((await office.handoffReport(actor, other, "2031-04-10", "2031-04-10", at)).total).toBe(1);
    await expect(office.handoffReport(maya, agencyId, "2031-04-09", "2031-04-09", at)).rejects.toMatchObject({ status: 403 });
    const officeMember = randomUUID();
    await database.db.insert(schema.user).values({ id: officeMember, email: `${officeMember}@example.test`, name: "Office member" });
    await database.db.insert(schema.memberships).values([{ agencyId, userId: officeMember, role: "office" },
      { agencyId: other, userId: officeMember, role: "office" }]);
    await office.changeAgencyRole(actor, agencyId, officeMember, "admin");
    expect((await office.agencySettings(actor, other)).members.find((member) => member.id === officeMember)?.role).toBe("office");
  });
});
