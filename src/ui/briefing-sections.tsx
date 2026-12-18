import { briefingFields, briefingKeys } from "./visit-presentation";
import type { BriefingField } from "@/briefing/content";

export function BriefingSections({ content, compact = false }: {
  content: Record<BriefingField, string>; compact?: boolean;
}) {
  return <dl className="divide-y divide-line">
    {briefingKeys.map((key) => <div key={key} className={compact ? "px-4 py-3" : "px-4 py-4"}>
      <dt className="text-sm font-semibold">{briefingFields[key]}</dt>
      <dd className={`mt-1 whitespace-pre-wrap wrap-break-word leading-relaxed text-muted ${compact ? "text-xs" : "text-base"}`}>{content[key]}</dd>
    </div>)}
  </dl>;
}
