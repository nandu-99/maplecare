import { CheckCircleIcon } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { ClockIcon } from "@phosphor-icons/react/dist/ssr/Clock";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { readinessLabels, type Readiness } from "./visit-presentation";

export function ReadinessMark({ status }: { status: Readiness }) {
  const Icon = status === "ready" ? CheckCircleIcon : status === "acknowledgment_pending" ? ClockIcon : WarningCircleIcon;
  return <span className={`inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${status === "ready"
    ? "bg-ready text-ready-foreground" : "bg-attention text-attention-foreground"}`}>
    <Icon size={14} weight="bold" aria-hidden /> {readinessLabels[status]}
  </span>;
}
