import { z } from "zod";
import { authenticated } from "@/server/request";
import { setAgencyTimeZone, setHandoffPolicy } from "@/server/workflow";

const agencySettings = z.object({ timeZone: z.string().max(100).refine((value) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}) });
const handoffPolicy = agencySettings.partial().extend({
  cutoffMinutes: z.int().min(0).max(1440),
  reminderMinutes: z.int().min(1).max(2880),
  escalationRecipient: z.string().trim().min(1).max(120).nullable(),
}).refine((value) => value.reminderMinutes > value.cutoffMinutes);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return authenticated(request, async (actor) => {
    const input = await request.json();
    const id = z.uuid().parse((await params).id);
    if (input && typeof input === "object" && "cutoffMinutes" in input) {
      return Response.json(await setHandoffPolicy(actor, id, handoffPolicy.parse(input)));
    }
    return Response.json(await setAgencyTimeZone(actor, id, agencySettings.parse(input).timeZone));
  });
}
