import { replayVisit } from "@/server/replay";

type Event = Parameters<typeof replayVisit>[0][number];
export type DemoEvent = Event & { time: string; label: string };

export const originalAssignment = "maya";
export const newAssignment = "jordan";
export const originalBriefing = "version-1";
export const revisedBriefing = "version-2";

export const scenarioStart: DemoEvent[] = [
  { type: "assignment_added", detail: { assignmentId: originalAssignment }, time: "8:15", label: "Maya assigned" },
  { type: "briefing_published", detail: { briefingId: originalBriefing }, time: "8:17", label: "Briefing published" },
  { type: "assignment_canceled", detail: {}, time: "8:30", label: "Maya called out" },
];

export const replacement: DemoEvent = {
  type: "assignment_replaced", detail: { assignmentId: newAssignment }, time: "8:36", label: "Jordan accepted the shift",
};
export const revision: DemoEvent = {
  type: "briefing_published", detail: { briefingId: revisedBriefing }, time: "8:40", label: "Arrival instructions updated",
};
export const validAck: DemoEvent = {
  type: "briefing_acknowledged", detail: { assignmentId: newAssignment, briefingId: revisedBriefing },
  time: "8:43", label: "Jordan acknowledged version 2",
};

export function summarizeDemo(events: DemoEvent[]) {
  const state = replayVisit(events);
  return {
    ...state,
    caregiver: state.assignmentId === newAssignment ? "Jordan Bell" : state.assignmentId === originalAssignment ? "Maya Reid" : null,
    version: state.briefingId === revisedBriefing ? 2 : 1,
    content: {
      arrival: state.briefingId === revisedBriefing ? "Use the side entrance and ring the bell marked Unit B." : "Use the front entrance and ring the bell marked Unit B.",
      instructions: "Introduce yourself and confirm the morning routine.",
      officeContact: "Call the agency office if you can’t get in.",
    },
    feed: events.slice(-3).reverse(),
  };
}

export type DemoSummary = ReturnType<typeof summarizeDemo>;
