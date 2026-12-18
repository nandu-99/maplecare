import { and, desc, eq, isNull } from "drizzle-orm";
import type { Transaction } from "../db";
import { activity, assignments, briefings } from "../db/schema";

export async function currentAssignment(tx: Transaction, visitId: string) {
  const [assignment] = await tx.select().from(assignments).where(and(
    eq(assignments.visitId, visitId), isNull(assignments.endedAt),
  ));
  return assignment;
}

export async function currentBriefing(tx: Transaction, visitId: string) {
  const [briefing] = await tx.select().from(briefings).where(eq(briefings.visitId, visitId))
    .orderBy(desc(briefings.version)).limit(1);
  return briefing;
}

export async function record(tx: Transaction, actorId: string | null, visitId: string,
  type: typeof activity.$inferInsert.type, detail: typeof activity.$inferInsert.detail) {
  await tx.insert(activity).values({ actorId, visitId, type, detail });
}
