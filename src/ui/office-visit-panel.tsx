import Link from "next/link";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import type { getVisit } from "@/server/workflow";
import { AssignmentForm, ResolveQuestionForm } from "./office-actions";
import { FollowUp, ResolveIssue } from "./handoff-actions";
import { HandoffStatus } from "./handoff-status";
import { outlineButton, readinessLabels, visitDate, visitTime } from "./visit-presentation";

type OfficeVisit = Extract<Awaited<ReturnType<typeof getVisit>>, { people: unknown }>;

const eventLabels = {
  visit_scheduled: "First visit scheduled",
  assignment_added: "Caregiver assigned",
  assignment_replaced: "Caregiver replaced",
  assignment_canceled: "Assignment canceled",
  briefing_published: "Briefing published",
  briefing_acknowledged: "Caregiver acknowledged the briefing",
  acknowledgment_rejected: "Earlier acknowledgment didn’t count",
  question_asked: "Caregiver asked a question",
  question_resolved: "Office answered and resolved a question",
  schedule_updated: "Schedule updated by provider",
  source_notes_updated: "Approved notes updated by provider",
  attendance_updated: "Attendance updated by provider",
  provider_event_ignored: "Provider event ignored",
  reminder_delivered: "Simulated reminder delivered",
  reminder_failed: "Simulated reminder attempt failed",
  reminder_skipped: "Reminder canceled before sending",
  issue_opened: "Cutoff missed · office issue opened",
  issue_closed: "Office issue closed",
  office_follow_up: "Office queued a follow-up",
} as const;

export function OfficeVisitPanel({ visit: data, briefingHref }: { visit: OfficeVisit; briefingHref: string }) {
  const { visit, timeZone, readiness, assignmentHistory, briefing, threads, timeline } = data;
  const openIssues = data.issues.filter((issue) => !issue.closedAt);
  return <div className="divide-y divide-line">
    <div className="space-y-3 px-5 py-4">
      <HandoffStatus status={readiness}
        attendance={visit.startedAt ? `Started at ${visitTime(timeZone, visit.startedAt)}` : "Visit not started"} />
      <p className="text-sm text-muted">Scheduled {visitDate(timeZone, visit.scheduledAt)} · {visitTime(timeZone, visit.scheduledAt)}</p>
      <AssignmentForm key={visit.id} visitId={visit.id} people={data.people} active={data.assignment?.caregiverId} />
      {assignmentHistory.length > 1 && <p className="text-xs text-muted">
        Previously assigned to {assignmentHistory.filter(({ assignment }) => assignment.endedAt).map(({ caregiverName }) => caregiverName).join(", ")}.
      </p>}
    </div>
    <section className="px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <div><h3 className="font-semibold">Visit briefing</h3>
          <p className="mt-0.5 text-sm text-muted">{briefing ? `Version ${briefing.version}${data.draft ? " · Draft changes" : ""}` : "Awaiting publication"}</p>
        </div>
        <Link href={briefingHref} scroll={false} className={outlineButton}>Open editor <ArrowUpRightIcon size={15} aria-hidden /></Link>
      </div>
      {briefing && <p className="mt-3 line-clamp-3 text-sm text-muted">{briefing.content.arrival}</p>}
    </section>
    {threads.length > 0 && <section className="px-5 py-4">
      <h3 className="font-semibold">Caregiver questions</h3>
      <ul className="mt-3 space-y-3">
        {threads.map((thread) => <li key={thread.id} className="rounded-lg bg-canvas p-3 text-sm">
          <p className="wrap-break-word">{thread.body}</p>
          {thread.resolvedAt ? <p className="mt-2 wrap-break-word text-muted"><strong>Office reply</strong> {thread.answer}</p>
            : <ResolveQuestionForm visitId={visit.id} questionId={thread.id} />}
        </li>)}
      </ul>
    </section>}
    <section className="space-y-3 px-5 py-4">
      <h3 className="font-semibold">Office follow-up</h3>
      {openIssues.map((issue) => <div className="grid gap-3 rounded-lg border border-line bg-attention p-3" key={issue.id}>
        <p className="text-sm font-medium text-attention-foreground">{readinessLabels[issue.reason]} · {issue.recipient}</p>
        <ResolveIssue visitId={visit.id} issueId={issue.id} />
      </div>)}
      {!openIssues.length && <p className="text-sm text-muted">No open cutoff issues.</p>}
      {data.simulationEnabled && data.assignment && briefing && !data.acknowledgment && !visit.startedAt && <FollowUp visitId={visit.id} />}
      {data.deliveries.length > 0 && <ul className="space-y-1 text-xs text-muted">
        {data.deliveries.slice(0, 4).map((delivery) => <li key={delivery.id}>
          {delivery.kind === "follow_up" ? "Manual follow-up" : "Reminder"} · {delivery.result ?? "queued"} · {visitTime(timeZone, delivery.dueAt)}
          {delivery.attempts > 0 && ` · ${delivery.attempts} ${delivery.attempts === 1 ? "attempt" : "attempts"}`}
        </li>)}
      </ul>}
      {data.simulationEnabled && <Link href={`/demo/${visit.id}`} className={outlineButton}>Open simulator</Link>}
    </section>
    <section className="px-5 py-4">
      <h3 className="font-semibold">Activity</h3>
      {timeline.length === 0 ? <p className="mt-2 text-sm text-muted">No activity yet.</p> :
        <ol className="mt-3 space-y-3 border-l border-line pl-3" aria-label="Visit activity">
          {[...timeline].reverse().map((event) => <li key={event.id} className="relative grid gap-1 text-sm">
            <span className="absolute top-2 -left-4 size-2 rounded-full bg-brand ring-2 ring-surface" aria-hidden />
            <span>{eventLabels[event.type]}</span>
            <span className="text-xs text-muted tabular-nums">{visitTime(timeZone, event.occurredAt)}
              {event.type === "briefing_published" && ` · Version ${event.detail.version}`}
              {event.detail.reason === "briefing_changed" && " · A newer briefing was published"}
              {event.detail.reason === "assignment_changed" && " · The caregiver assignment changed"}
              {event.type === "provider_event_ignored" && ` · ${String(event.detail.reason).replaceAll("_", " ")} (${event.detail.eventId})`}
              {event.type === "reminder_skipped" && ` · ${String(event.detail.reason).replaceAll("_", " ")}`}
            </span>
          </li>)}
        </ol>}
    </section>
  </div>;
}
