export function VisitMark({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 bg-current [mask:url('/visit-mark.svg')_center/contain_no-repeat] ${className}`} />;
}

export function VisitLogo() {
  return <>
    <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-primary text-white shadow-[inset_0_1px_0_#ffffff45,0_2px_4px_#6d2d1822]">
      <VisitMark className="size-[22px]" />
    </span>
    <span className="font-display font-semibold tracking-[-0.035em]">First Visit Readiness</span>
  </>;
}
