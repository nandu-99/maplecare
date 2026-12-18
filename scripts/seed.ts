import "dotenv/config";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import { activity, agencies, assignments, briefings, memberships, sourceNotes, visits } from "../src/db/schema";
import { provisionUser } from "../src/server/provision";
import { syncHandoff } from "../src/server/handoff-jobs";

const agencyId = "64e7c78a-8ec0-452d-b6a5-d035d33902ca";
const visitId = "beee3da0-4a0f-48b7-82e1-4d186e70e6fb";

async function seed() {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 12) throw new Error("Set DEMO_PASSWORD to at least 12 characters.");
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in .env.");

  const demoUsers = [
    { name: "Dana Reed", email: "dana@maplecare.example", role: "admin" },
    { name: "Pat Ellis", email: "pat@maplecare.example", role: "office" },
    { name: "Maya Reid", email: "maya@maplecare.example", role: "caregiver" },
    { name: "Jordan Bell", email: "jordan@maplecare.example", role: "caregiver" },
  ] as const;

  const users = await Promise.all(demoUsers.map(async (person) => ({
    user: await provisionUser({ ...person, password }), role: person.role,
  })));
  const admin = users[0].user;
  const maya = users[2].user;

  await db.insert(agencies).values({
    id: agencyId, name: "Juniper Home Care", timeZone: "America/Los_Angeles", simulationEnabled: true,
  }).onConflictDoUpdate({ target: agencies.id, set: { simulationEnabled: true } });
  await db.insert(memberships).values(users.map(({ user, role }) => ({ agencyId, userId: user.id, role })))
    .onConflictDoNothing();
  const scheduledAt = new Date();
  scheduledAt.setUTCDate(scheduledAt.getUTCDate() + 1);
  scheduledAt.setUTCHours(17, 0, 0, 0);
  await db.transaction(async (tx) => {
    const [visit] = await tx.insert(visits).values({ id: visitId, agencyId, clientName: "Eleanor P.", scheduledAt })
      .onConflictDoNothing().returning();
    if (!visit) return;

    const content = {
      arrival: "Use the front entrance and ring the bell marked Unit B.",
      instructions: "Introduce yourself and confirm the morning routine before starting.",
      officeContact: "Contact the agency office if you cannot get in.",
      sources: ["Approved first-visit notes"],
    };
    const [assignment] = await tx.insert(assignments).values({ visitId, caregiverId: maya.id }).returning();
    const [briefing] = await tx.insert(briefings).values({ visitId, version: 1, content }).returning();
    await tx.insert(activity).values([
      { visitId, actorId: admin.id, type: "visit_scheduled", detail: { scheduledAt: scheduledAt.toISOString() } },
      { visitId, actorId: admin.id, type: "assignment_added", detail: { assignmentId: assignment.id, caregiverId: maya.id } },
      { visitId, actorId: admin.id, type: "briefing_published", detail: { briefingId: briefing.id, version: 1 } },
    ]);
    await syncHandoff(tx, visit, admin.id);
  });
  const originalNote = "Eleanor prefers to review her morning routine at the start of the visit. The family confirmed the entrance and bell in the current briefing. Contact the office if access is unclear.";
  const body = [
    "Arrival: Use the front entrance and ring the bell marked Unit B.",
    "Visit: Introduce yourself and confirm the morning routine before starting.",
    "Office contact: Call the agency office if you cannot get in.",
  ].join("\n");
  await db.insert(sourceNotes).values({ visitId, title: "Approved first-visit notes", body }).onConflictDoUpdate({
    target: [sourceNotes.visitId, sourceNotes.title], set: { body },
    setWhere: eq(sourceNotes.body, originalNote),
  });
  console.log("Sample agency ready. Sign in as dana, pat, maya, or jordan at maplecare.example.");
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => pool.end());
