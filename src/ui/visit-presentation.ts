export const readinessLabels = {
  needs_coverage: "Needs coverage",
  briefing_required: "Briefing required",
  question_open: "Question open",
  acknowledgment_pending: "Briefing pending",
  ready: "Ready",
} as const;

export type Readiness = keyof typeof readinessLabels;

export { briefingFields, briefingKeys } from "@/briefing/content";

export function visitTime(timeZone: string, value: Date) {
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(value);
}

export function visitDate(timeZone: string, value: Date) {
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", month: "short", day: "numeric" }).format(value);
}

export function visitDay(timeZone: string, value: Date) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
}

export const solidButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#984108] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";
export const outlineButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";
export const control = "min-h-10 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:opacity-50";
