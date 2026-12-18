import type { activity } from "../db/schema";
import { briefingStatus } from "./status";

type VisitEvent = Pick<typeof activity.$inferSelect, "type" | "detail">;

export function replayVisit(events: VisitEvent[]) {
  let assignmentId: string | null = null;
  let briefingId: string | null = null;
  let startedAt: string | null = null;
  const acknowledgments = new Set<string>();
  const questions = new Map<string, string>();
  const issues = new Set<string>();
  const id = (value: string | number | null | undefined) => typeof value === "string" ? value : null;
  for (const { type, detail } of events) {
    const assignment = id(detail.assignmentId);
    const briefing = id(detail.briefingId);
    const question = id(detail.questionId);
    const issue = id(detail.issueId);
    switch (type) {
      case "assignment_added":
      case "assignment_replaced": assignmentId = assignment; break;
      case "assignment_canceled": assignmentId = null; break;
      case "briefing_published": briefingId = briefing; break;
      case "briefing_acknowledged":
        if (assignment && briefing) acknowledgments.add(`${assignment}:${briefing}`);
        break;
      case "question_asked":
        if (assignment && question) questions.set(question, assignment);
        break;
      case "question_resolved":
        if (question) questions.delete(question);
        break;
      case "attendance_updated": startedAt = id(detail.startedAt); break;
      case "issue_opened":
        if (issue) issues.add(issue);
        break;
      case "issue_closed":
        if (issue) issues.delete(issue);
        break;
    }
  }

  return {
    assignmentId, briefingId, startedAt, issueIds: [...issues].sort(),
    readiness: briefingStatus({
      assigned: !!assignmentId, published: !!briefingId,
      acknowledged: acknowledgments.has(`${assignmentId}:${briefingId}`),
      blockingQuestion: !!assignmentId && [...questions.values()].includes(assignmentId),
    }),
  };
}
