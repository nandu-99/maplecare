type BriefingStatus = "needs_coverage" | "briefing_required" | "question_open" | "acknowledgment_pending" | "ready";

export function briefingStatus(state: {
  assigned: boolean;
  published: boolean;
  acknowledged: boolean;
  blockingQuestion: boolean;
}): BriefingStatus {
  if (!state.assigned) return "needs_coverage";
  if (!state.published) return "briefing_required";
  if (state.blockingQuestion) return "question_open";
  if (!state.acknowledged) return "acknowledgment_pending";
  return "ready";
}
