import "dotenv/config";
import { eq } from "drizzle-orm";
import type { BriefingContent } from "../src/briefing/content";
import { db, pool } from "../src/db";
import { acknowledgments, activity, assignments, briefings, memberships, questions, sourceNotes, user, visits } from "../src/db/schema";
import { claimJob, processClaim, syncHandoff } from "../src/server/handoff-jobs";
import { listVisits } from "../src/server/workflow";

const agencyId = "64e7c78a-8ec0-452d-b6a5-d035d33902ca";
const minute = 60_000;

type DemoCase = {
  id: string;
  name: string;
  caregiver?: "maya" | "jordan";
  hourUtc: number;
  arrival: string;
  publish: boolean;
  acknowledged?: boolean;
  revisedArrival?: string;
  question?: string;
  past?: boolean;
};

const startedPending: DemoCase = {
  id: "154a4001-3ed5-4b04-b9cb-d971cb38d008", name: "Nora D.", caregiver: "maya", hourUtc: 17,
  arrival: "Use the ramp at the front entrance.", publish: true, past: true,
};

const cases: DemoCase[] = [
  {
    id: "154a4001-3ed5-4b04-b9cb-d971cb38d002", name: "Ava M.", hourUtc: 18,
    arrival: "Take the front path and ring the doorbell marked 2.", publish: true,
  },
  {
    id: "154a4001-3ed5-4b04-b9cb-d971cb38d003", name: "Sam K.", caregiver: "jordan", hourUtc: 19,
    arrival: "Use the main lobby and ask the desk for Unit 4.", publish: false,
  },
  {
    id: "154a4001-3ed5-4b04-b9cb-d971cb38d004", name: "Helen W.", caregiver: "maya", hourUtc: 20,
    arrival: "Use the courtyard entrance.", publish: true, acknowledged: true,
    question: "Which courtyard entrance has the ramp?",
  },
  {
    id: "154a4001-3ed5-4b04-b9cb-d971cb38d005", name: "Robert M.", caregiver: "jordan", hourUtc: 21,
    arrival: "Ring the bell beside the front door.", publish: true, acknowledged: true,
  },
  {
    id: "154a4001-3ed5-4b04-b9cb-d971cb38d006", name: "Luis R.", caregiver: "jordan", hourUtc: 22,
    arrival: "Check in at the front desk.", publish: true, acknowledged: true,
    revisedArrival: "Use the side entrance and ring the bell marked 3.",
  },
  {
    id: "154a4001-3ed5-4b04-b9cb-d971cb38d007", name: "Victor S.", caregiver: "jordan", hourUtc: 18,
    arrival: "Use the main entrance and ring the doorbell marked 1.", publish: true, acknowledged: true, past: true,
  },
  startedPending,
];

async function seedCases() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL to the seeded local demo database.");
  const members = await db.select({ id: user.id, email: user.email, role: memberships.role }).from(memberships)
    .innerJoin(user, eq(user.id, memberships.userId)).where(eq(memberships.agencyId, agencyId));
  const admin = members.find((member) => member.email === "dana@maplecare.example" && member.role === "admin");
  const maya = members.find((member) => member.email === "maya@maplecare.example" && member.role === "caregiver");
  const jordan = members.find((member) => member.email === "jordan@maplecare.example" && member.role === "caregiver");
  if (!admin || !maya || !jordan) throw new Error("Seed the Juniper Home Care demo accounts first.");
  const caregivers = { maya: maya.id, jordan: jordan.id };

  const now = new Date();
  await db.transaction(async (tx) => {
    for (const scenario of cases) {
      const scheduledAt = new Date(now);
      scheduledAt.setUTCDate(scheduledAt.getUTCDate() + (scenario.past ? -1 : 1));
      scheduledAt.setUTCHours(scenario.hourUtc, 0, 0, 0);
      const startedAt = scenario.past ? scheduledAt : null;
      const [visit] = await tx.insert(visits).values({
        id: scenario.id, agencyId, clientName: scenario.name, scheduledAt, startedAt,
      }).onConflictDoNothing().returning();
      if (!visit) continue;

      const preparationTime = new Date(Math.min(now.getTime() - 60 * minute, scheduledAt.getTime() - 120 * minute));
      let eventTime = preparationTime.getTime();
      const record = async (actorId: string, type: typeof activity.$inferInsert.type, detail: typeof activity.$inferInsert.detail) => {
        await tx.insert(activity).values({ actorId, visitId: visit.id, type, detail, occurredAt: new Date(eventTime) });
        eventTime += minute;
      };
      await record(admin.id, "visit_scheduled", { scheduledAt: scheduledAt.toISOString() });

      const caregiverId = scenario.caregiver ? caregivers[scenario.caregiver] : undefined;
      const [assignment] = caregiverId ? await tx.insert(assignments).values({
        visitId: visit.id, caregiverId, assignedAt: new Date(eventTime),
      }).returning() : [];
      if (assignment) await record(admin.id, "assignment_added", { assignmentId: assignment.id, caregiverId: assignment.caregiverId });

      const content: BriefingContent = {
        arrival: scenario.arrival,
        instructions: "Introduce yourself and confirm the preferred first-visit routine.",
        officeContact: "Call the office if access instructions are unclear.",
        sources: ["Approved first-visit notes"],
      };
      await tx.insert(sourceNotes).values({
        visitId: visit.id, title: content.sources[0], approvedAt: preparationTime,
        body: `Arrival: ${scenario.revisedArrival ?? content.arrival}\nVisit: ${content.instructions}\nOffice contact: ${content.officeContact}`,
      });

      if (scenario.publish) {
        const [briefing] = await tx.insert(briefings).values({
          visitId: visit.id, version: 1, content, publishedAt: new Date(eventTime),
        }).returning();
        await record(admin.id, "briefing_published", { briefingId: briefing.id, version: briefing.version });

        if (scenario.acknowledged && assignment) {
          await tx.insert(acknowledgments).values({
            assignmentId: assignment.id, briefingId: briefing.id, acceptedAt: new Date(eventTime),
          });
          await record(assignment.caregiverId, "briefing_acknowledged", { assignmentId: assignment.id, briefingId: briefing.id });
        }
        if (scenario.revisedArrival) {
          const [revision] = await tx.insert(briefings).values({
            visitId: visit.id, version: 2, content: { ...content, arrival: scenario.revisedArrival }, publishedAt: new Date(eventTime),
          }).returning();
          await record(admin.id, "briefing_published", { briefingId: revision.id, version: revision.version });
        }
      }

      if (scenario.question && assignment) {
        const [question] = await tx.insert(questions).values({
          assignmentId: assignment.id, body: scenario.question, askedAt: new Date(eventTime),
        }).returning();
        await record(assignment.caregiverId, "question_asked", { questionId: question.id, assignmentId: assignment.id });
      }
      if (startedAt) {
        eventTime = startedAt.getTime();
        await record(admin.id, "attendance_updated", { startedAt: startedAt.toISOString() });
      }
      await syncHandoff(tx, visit, admin.id);
    }
  });

  let claim = await claimJob(now, 30_000, startedPending.id);
  while (claim) {
    await processClaim(claim, now);
    claim = await claimJob(now, 30_000, startedPending.id);
  }

  const queue = await listVisits(admin.id, agencyId);
  console.table(queue.map(({ clientName, caregiverName, readiness, startedAt, cutoffMissed }) => ({
    client: clientName, caregiver: caregiverName ?? "Unassigned", readiness, started: !!startedAt, openCutoff: !!cutoffMissed,
  })));
}

seedCases().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => pool.end());
