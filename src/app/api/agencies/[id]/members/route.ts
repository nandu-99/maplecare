import { z } from "zod";
import { changeAgencyRole } from "@/server/agency-office";
import { authenticated } from "@/server/request";

const roleChange = z.object({
  userId: z.string().min(1).max(128), role: z.enum(["admin", "office", "caregiver"]),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return authenticated(request, async (actor) => {
    const id = z.uuid().parse((await params).id);
    const input = roleChange.parse(await request.json());
    return Response.json(await changeAgencyRole(actor, id, input.userId, input.role));
  });
}
