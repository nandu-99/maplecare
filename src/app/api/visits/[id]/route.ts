import { z } from "zod";
import { briefingContentInput } from "@/briefing/input";
import { authenticated } from "@/server/request";
import {
  acknowledge, askQuestion, assignCaregiver, followUpOnVisit, getVisit, publishBriefing, resolveHandoffIssue, resolveQuestion, saveDraft,
} from "@/server/workflow";

const line = z.string().trim().min(1).max(4000);
const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("assign"), caregiverId: z.string().min(1).max(128).nullable() }),
  z.object({ type: z.literal("save_draft"), content: briefingContentInput }),
  z.object({ type: z.literal("publish"), content: briefingContentInput }),
  z.object({ type: z.literal("acknowledge"), assignmentId: z.uuid(), briefingId: z.uuid(),
    clientAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)).optional() }),
  z.object({ type: z.literal("ask_question"), assignmentId: z.uuid(), body: line }),
  z.object({ type: z.literal("resolve_question"), questionId: z.uuid(), answer: line }),
  z.object({ type: z.literal("follow_up") }),
  z.object({ type: z.literal("resolve_issue"), issueId: z.uuid(), note: line }),
]);

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return authenticated(request, async (actor) =>
    Response.json(await getVisit(actor, z.uuid().parse((await params).id))));
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return authenticated(request, async (actor) => {
    const id = z.uuid().parse((await params).id);
    const command = action.parse(await request.json());
    switch (command.type) {
      case "assign": return Response.json(await assignCaregiver(actor, id, command.caregiverId));
      case "save_draft": return Response.json(await saveDraft(actor, id, command.content));
      case "publish": return Response.json(await publishBriefing(actor, id, command.content));
      case "acknowledge": {
        const result = await acknowledge(actor, id, command);
        return Response.json(result, { status: result.accepted ? 200 : 409 });
      }
      case "ask_question": return Response.json(await askQuestion(actor, id, command.assignmentId, command.body));
      case "resolve_question": return Response.json(await resolveQuestion(actor, id, command.questionId, command.answer));
      case "follow_up": return Response.json(await followUpOnVisit(actor, id));
      case "resolve_issue": return Response.json(await resolveHandoffIssue(actor, id, command.issueId, command.note));
    }
  });
}
