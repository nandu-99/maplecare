import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

describe.skipIf(!process.env.DATABASE_TEST_URL)("PostgreSQL first-visit workflow", () => {
  let database: typeof import("../db");
  let schema: typeof import("../db/schema");
  let workflow: typeof import("./workflow");
  let agencyId: string;
  let otherAgencyId: string;
  const admin = randomUUID();
  const office = randomUUID();
  const maya = randomUUID();
  const jordan = randomUUID();
  const outsider = randomUUID();
  const content = {
    arrival: "Use the front door.",
    instructions: "Confirm the morning routine.",
    officeContact: "Call the agency office.",
    sources: ["Approved assessment"],
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.DATABASE_TEST_URL;
    database = await import("../db");
    schema = await import("../db/schema");
    workflow = await import("./workflow");
    await database.db.insert(schema.user).values([admin, office, maya, jordan, outsider].map((id) => ({
      id, name: id, email: `${id}@example.test`,
    })));
    const [agency, otherAgency] = await database.db.insert(schema.agencies).values([
      { name: "Juniper", timeZone: "America/Los_Angeles" }, { name: "Cedar", timeZone: "America/New_York" },
    ]).returning();
    agencyId = agency.id;
    otherAgencyId = otherAgency.id;
    await database.db.insert(schema.memberships).values([
      { agencyId, userId: admin, role: "admin" }, { agencyId, userId: office, role: "office" },
      { agencyId, userId: maya, role: "caregiver" }, { agencyId, userId: jordan, role: "caregiver" },
      { agencyId: otherAgencyId, userId: outsider, role: "office" },
    ]);
  });

  afterAll(async () => { await database?.pool.end(); });

  async function visit() {
    return workflow.scheduleVisit(office, agencyId, {
      clientName: "Eleanor P.", scheduledAt: new Date("2030-01-01T17:00:00Z"), isFirstVisit: true,
    });
  }

  it("scopes office and caregiver access, and limits settings to admins", async () => {
    const first = await visit();
    await workflow.assignCaregiver(admin, first.id, maya);
    await expect(workflow.getVisit(outsider, first.id)).rejects.toMatchObject({ status: 404 });
    await expect(workflow.assignCaregiver(outsider, first.id, null)).rejects.toMatchObject({ status: 404 });
    await expect(workflow.getVisit(jordan, first.id)).rejects.toMatchObject({ status: 404 });
    await expect(workflow.saveDraft(maya, first.id, content)).rejects.toMatchObject({ status: 403 });
    await expect(workflow.listVisits(outsider, agencyId)).rejects.toMatchObject({ status: 404 });
    await expect(workflow.setAgencyTimeZone(office, agencyId, "UTC")).rejects.toMatchObject({ status: 403 });
    expect((await workflow.setAgencyTimeZone(admin, agencyId, "UTC")).timeZone).toBe("UTC");
    expect(await workflow.listVisits(maya, agencyId)).toEqual(expect.arrayContaining([expect.objectContaining({ id: first.id })]));
    expect(await workflow.listVisits(jordan, agencyId)).toEqual([]);
    expect(await workflow.listVisits(office, agencyId)).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: first.id, readiness: "briefing_required" }),
    ]));
  });

  it("keeps assignment history and rejects an acknowledgment from the replaced caregiver", async () => {
    const first = await visit();
    const previous = (await workflow.assignCaregiver(office, first.id, maya))!;
    await workflow.saveDraft(office, first.id, content);
    const published = await workflow.publishBriefing(office, first.id, content);
    const replacement = (await workflow.assignCaregiver(office, first.id, jordan))!;
    expect(replacement.id).not.toBe(previous.id);
    await expect(workflow.getVisit(maya, first.id)).rejects.toMatchObject({ status: 404 });
    expect(await workflow.acknowledge(maya, first.id, { assignmentId: previous.id, briefingId: published.id }))
      .toEqual({ accepted: false, reason: "assignment_changed" });
    const snapshot = await workflow.getVisit(office, first.id);
    expect(snapshot.readiness).toBe("acknowledgment_pending");
    expect("assignmentHistory" in snapshot && snapshot.assignmentHistory).toEqual([
      expect.objectContaining({ assignment: expect.objectContaining({ id: previous.id, endReason: "replaced" }) }),
      expect.objectContaining({ assignment: expect.objectContaining({ id: replacement.id, endedAt: null }) }),
    ]);
    await workflow.assignCaregiver(office, first.id, null);
    expect((await workflow.getVisit(office, first.id)).readiness).toBe("needs_coverage");
  });

  it("serializes publishing and acknowledgments and accepts the current acknowledgment once", async () => {
    const first = await visit();
    const assignment = (await workflow.assignCaregiver(office, first.id, maya))!;
    await workflow.saveDraft(office, first.id, content);
    const previous = await workflow.publishBriefing(office, first.id, content);
    const nextContent = { ...content, arrival: "Use the side entrance." };
    await workflow.saveDraft(office, first.id, nextContent);
    expect((await workflow.getVisit(maya, first.id)).briefing?.id).toBe(previous.id);

    const [current] = await Promise.all([
      workflow.publishBriefing(office, first.id, nextContent),
      workflow.acknowledge(maya, first.id, { assignmentId: assignment.id, briefingId: previous.id }),
    ]);
    await expect(workflow.acknowledge(maya, first.id, { assignmentId: assignment.id, briefingId: previous.id }))
      .resolves.toEqual({ accepted: false, reason: "briefing_changed" });
    const pending = await workflow.getVisit(office, first.id);
    expect(pending.readiness).toBe("acknowledgment_pending");
    expect(await workflow.listVisits(office, agencyId)).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: first.id, readiness: "acknowledgment_pending" }),
    ]));
    expect("timeline" in pending && pending.timeline).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "acknowledgment_rejected", detail: expect.objectContaining({ reason: "briefing_changed" }) }),
    ]));

    const valid = { assignmentId: assignment.id, briefingId: current.id };
    const results = await Promise.all([
      workflow.acknowledge(maya, first.id, valid), workflow.acknowledge(maya, first.id, valid),
    ]);
    expect(results.filter((result) => result.accepted && !result.duplicate)).toHaveLength(1);
    const ready = await workflow.getVisit(maya, first.id);
    expect(ready.readiness).toBe("ready");
    const question = await workflow.askQuestion(maya, first.id, assignment.id, "Which bell should I ring?");
    expect((await workflow.getVisit(office, first.id)).readiness).toBe("question_open");
    expect(await workflow.listVisits(office, agencyId)).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: first.id, readiness: "question_open" }),
    ]));
    await workflow.resolveQuestion(office, first.id, question.id, "Ring the bell marked Unit B.");
    expect((await workflow.getVisit(office, first.id)).readiness).toBe("ready");
  });
});
