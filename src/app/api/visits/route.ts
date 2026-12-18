import { z } from "zod";
import { authenticated } from "@/server/request";
import { listVisits, scheduleVisit } from "@/server/workflow";

const visitInput = z.object({
  agencyId: z.uuid(), clientName: z.string().trim().min(1).max(150),
  scheduledAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  isFirstVisit: z.boolean().default(true),
});

export async function GET(request: Request) {
  return authenticated(request, async (actor) => {
    const agencyId = z.uuid().parse(new URL(request.url).searchParams.get("agencyId"));
    return Response.json(await listVisits(actor, agencyId));
  });
}

export async function POST(request: Request) {
  return authenticated(request, async (actor) => {
    const { agencyId, ...visit } = visitInput.parse(await request.json());
    return Response.json(await scheduleVisit(actor, agencyId, visit), { status: 201 });
  });
}
