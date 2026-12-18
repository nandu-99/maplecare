import { ClockIcon } from "@phosphor-icons/react/dist/ssr/Clock";
import { ReadinessMark } from "./readiness-mark";
import type { Readiness } from "./visit-presentation";

export function HandoffStatus({ status, attendance }: { status: Readiness; attendance: string }) {
  return <div className="flex flex-wrap items-center justify-between gap-2">
    <ReadinessMark status={status} />
    <span className="inline-flex items-center gap-1.5 text-xs text-muted"><ClockIcon size={15} aria-hidden /> {attendance}</span>
  </div>;
}
