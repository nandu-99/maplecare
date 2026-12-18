import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { DemoSandbox } from "@/ui/demo-sandbox";
import { VisitLogo } from "@/ui/visit-logo";

export default function DemoPage() {
  return <>
    <header className="border-b border-[#e9ded3] bg-white">
      <div className="mx-auto flex min-h-[62px] max-w-[1176px] items-center justify-between gap-3 px-4 sm:px-7 lg:px-9">
        <Link href="/" className="inline-flex min-w-0 items-center gap-2 text-sm sm:text-base"><VisitLogo /></Link>
        <Link href="/office/visits" className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-[#984108] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:text-sm">
          Open dashboard <ArrowRightIcon size={14} aria-hidden />
        </Link>
      </div>
    </header>
    <main className="min-h-[calc(100dvh-62px)] bg-[linear-gradient(165deg,#fcf2e8_0%,#faf8f5_38%,#f9f8f6_75%)]">
      <div className="mx-auto max-w-[1176px] px-4 pb-9 pt-7 sm:px-7 sm:pb-12 sm:pt-10 lg:px-9">
        <header className="mb-5 sm:mb-7">
          <h1 className="font-display text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-5xl">Try the first-visit handoff</h1>
          <p className="mt-3 max-w-[38rem] text-sm leading-relaxed text-muted sm:text-base">
            Eleanor’s home care visit starts at 9:00 AM. Her caregiver called out. Follow the handoff from finding coverage to recording the start of the visit.
          </p>
        </header>
        <DemoSandbox />
      </div>
    </main>
  </>;
}
