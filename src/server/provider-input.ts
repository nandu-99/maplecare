import { z } from "zod";

const instant = z.iso.datetime({ offset: true });
const note = z.object({ title: z.string().trim().min(1).max(120), body: z.string().trim().min(1).max(4000) });
export const snapshotInput = z.discriminatedUnion("stream", [
  z.object({ stream: z.literal("schedule"), scheduledAt: instant, clientName: z.string().trim().min(1).max(150) }),
  z.object({ stream: z.literal("assignment"), caregiverId: z.string().min(1).max(128).nullable() }),
  z.object({ stream: z.literal("notes"), notes: z.array(note).max(20).refine((notes) =>
    new Set(notes.map(({ title }) => title)).size === notes.length, "Source note titles must be unique.") }),
  z.object({ stream: z.literal("attendance"), startedAt: instant.nullable() }),
]);

export type ProviderSnapshot = z.infer<typeof snapshotInput>;

export const simulatorInput = z.discriminatedUnion("type", [
  z.object({ type: z.literal("stage"), revision: z.int().positive(), snapshot: snapshotInput }),
  z.object({ type: z.literal("deliver"), eventId: z.string().min(1).max(150),
    revision: z.int().positive().nullable(), snapshot: snapshotInput }),
  z.object({ type: z.literal("submit_offline_ack"), assignmentId: z.uuid(), briefingId: z.uuid(),
    clientAt: instant }),
  z.object({ type: z.literal("process_due_jobs") }),
]);
