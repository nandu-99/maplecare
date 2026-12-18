import { CalendarBlankIcon } from "@phosphor-icons/react/dist/ssr/CalendarBlank";
import { InfoIcon } from "@phosphor-icons/react/dist/ssr/Info";
import type { getVisit } from "@/server/workflow";
import { BriefingSections } from "./briefing-sections";
import { CaregiverActions } from "./caregiver-actions";
import { ReadinessMark } from "./readiness-mark";
import { briefingFields, visitDate, visitTime } from "./visit-presentation";

type CaregiverVisit = Extract<Awaited<ReturnType<typeof getVisit>>, { changedFields: unknown }>;

export function CaregiverVisitContent({ state, accountId }: { state: CaregiverVisit; accountId: string }) {
  const { briefing, visit, timeZone, changedFields: changes } = state;
  if (!state.assignment) return null;

  return <>
    <div className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5">
      <span className="inline-flex items-center gap-2 text-sm text-muted">
        <CalendarBlankIcon size={17} aria-hidden /> {visitDate(timeZone, visit.scheduledAt)} · {visitTime(timeZone, visit.scheduledAt)}
      </span>
      <ReadinessMark status={state.readiness} />
    </div>
    <div className="space-y-4 px-4 pb-4 sm:px-5">
      {changes.length > 0 && <div className="flex items-start gap-2 rounded-xl bg-attention p-4 text-sm text-attention-foreground">
        <InfoIcon size={20} className="shrink-0" aria-hidden />
        <p><strong>{changes.length === 1 ? `${briefingFields[changes[0]]} changed` : "Briefing updated"}</strong>
          {changes.length > 1 && <span className="mt-1 block">{changes.map((key) => briefingFields[key]).join(", ")}</span>}
        </p>
      </div>}
      {briefing ? <section className="divide-y divide-line rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 px-4 py-3"><h2 className="font-semibold">Visit briefing</h2>
          <span className="text-sm text-muted">Version {briefing.version}</span></div>
        <BriefingSections content={briefing.content} />
      </section> : <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">The office hasn’t published a briefing for this visit yet.</p>}
      {state.threads.length > 0 && <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="font-semibold">Questions for the office</h2>
        <ul className="mt-3 grid gap-3">
          {state.threads.map((thread) => <li key={thread.id} className="rounded-lg bg-canvas p-3 text-sm">
            <p className="wrap-break-word">{thread.body}</p>
            <p className="mt-2 wrap-break-word text-muted">{thread.answer ? `Office reply: ${thread.answer}` : "Waiting for the office"}</p>
          </li>)}
        </ul>
      </section>}
    </div>
    <CaregiverActions key={`${accountId}/${visit.id}`} accountId={accountId} visitId={visit.id} assignmentId={state.assignment.id}
      briefingId={briefing?.id} acknowledged={!!state.acknowledgment} />
  </>;
}
