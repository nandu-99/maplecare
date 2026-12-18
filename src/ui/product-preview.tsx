import { CalendarBlankIcon } from "@phosphor-icons/react/dist/ssr/CalendarBlank";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { ClipboardTextIcon } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import type { DemoSummary } from "./demo-visit";
import { BriefingSections } from "./briefing-sections";
import { HandoffStatus } from "./handoff-status";

export function OfficePreview({ summary }: { summary: DemoSummary }) {
  return <div className="overflow-hidden rounded-[18px] border border-charcoal bg-charcoal p-2.5 text-white shadow-[0_20px_56px_-30px_#29242165] sm:p-3.5">
    <div className="flex items-center justify-between gap-2 px-1 pb-3 pt-0.5 sm:px-1.5">
      <span className="flex items-center gap-2 text-xs font-medium sm:text-sm">
        <ClipboardTextIcon size={17} weight="duotone" aria-hidden /> Juniper Home Care
      </span>
      <span className="text-xs text-white/65">Scheduler view</span>
    </div>
    <div className="overflow-hidden rounded-[11px] bg-surface text-ink">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5">
        <span className="flex items-center gap-2 text-sm font-semibold"><CalendarBlankIcon size={17} aria-hidden /> First visits</span>
        <span className="text-xs text-muted">Today</span>
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-[#F6D7BC] bg-attention px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <span className="text-sm font-semibold">Eleanor P.</span>
          <span className="mt-0.5 block truncate text-xs tabular-nums text-muted">9:00 AM · {summary.caregiver ?? "Unassigned"}</span>
        </div>
        <ArrowUpRightIcon className="text-attention-foreground" size={17} aria-hidden />
      </div>
      <div className="space-y-3.5 px-4 py-4 sm:px-5">
        <HandoffStatus status={summary.readiness} attendance={summary.startedAt ? "Started at 9:00 AM" : "Visit not started"} />
        <div className="rounded-lg bg-canvas p-3">
          <p className="mb-2 text-xs font-semibold text-muted">Visit activity</p>
          <ul className="space-y-2">
            {summary.feed.map(({ time, label }, index) => <li key={`${time}:${label}:${index}`} className="flex min-w-0 items-baseline gap-2 text-xs">
              <span className={`mr-0.5 inline-block size-1.5 shrink-0 self-center rounded-full ${index === 0 ? "bg-brand" : "bg-line"}`} aria-hidden />
              <span className="min-w-9 text-muted tabular-nums">{time}</span><span className="min-w-0">{label}</span>
            </li>)}
          </ul>
        </div>
      </div>
    </div>
  </div>;
}

export function CaregiverPreview({ summary, readOnly }: { summary: DemoSummary; readOnly?: boolean }) {
  const ready = summary.readiness === "ready";
  const acknowledgmentClass = `inline-flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${ready
    ? "bg-ready text-ready-foreground" : "bg-primary text-white"}`;
  const acknowledgment = <><CheckCircleIcon size={15} aria-hidden /> {ready ? "Acknowledged" : "I’ve read this"}</>;
  return <div className="overflow-hidden rounded-[18px] border border-line bg-surface shadow-[0_16px_36px_-28px_#29242155]">
    <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
      <div><span className="text-xs font-medium text-muted">Caregiver view</span>
        <p className="text-base font-semibold">Eleanor P.</p>
        <p className="text-xs text-muted tabular-nums">Today · 9:00 AM</p></div>
      <span className="rounded-md bg-canvas px-2 py-1 text-xs text-muted">Version {summary.version}</span>
    </div>
    {summary.version === 2 && <p className="border-b border-[#F6D7BC] bg-attention px-4 py-2 text-xs font-medium text-attention-foreground">
      Arrival instructions changed
    </p>}
    <BriefingSections content={summary.content} compact />
    <div className="border-t border-line px-4 py-3">
      {readOnly && !ready
        ? <span className="block rounded-lg bg-canvas px-3 py-2 text-center text-xs font-medium text-muted">
            {summary.assignmentId ? "Awaiting synced acknowledgment" : "Awaiting caregiver assignment"}
          </span>
        : <span className={acknowledgmentClass}>{acknowledgment}</span>}
    </div>
  </div>;
}
