import { z } from "zod";
import { simulatorInput } from "@/server/provider-input";
import { authenticated } from "@/server/request";
import { deliverProviderEvent, inspectSimulation, processDueDemoJobs, stageSource, submitOfflineFixture } from "@/server/simulator";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  return authenticated(request, async (actor) =>
    Response.json(await inspectSimulation(actor, z.uuid().parse((await params).id))));
}

export async function POST(request: Request, { params }: Context) {
  return authenticated(request, async (actor) => {
    const id = z.uuid().parse((await params).id);
    const command = simulatorInput.parse(await request.json());
    switch (command.type) {
      case "stage": return Response.json(await stageSource(actor, id, command.revision, command.snapshot));
      case "deliver": return Response.json(await deliverProviderEvent(actor, id, command));
      case "submit_offline_ack": return Response.json(await submitOfflineFixture(actor, id, command));
      case "process_due_jobs": return Response.json(await processDueDemoJobs(actor, id));
    }
  });
}
