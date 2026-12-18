import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { CalendarBlankIcon } from "@phosphor-icons/react/dist/ssr/CalendarBlank";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { NotePencilIcon } from "@phosphor-icons/react/dist/ssr/NotePencil";
import { GitHubLink } from "@/ui/github-link";
import { LandingAuditTrail } from "@/ui/landing-audit-trail";
import { LandingChapters } from "@/ui/landing-chapters";
import { LandingFooter } from "@/ui/landing-footer";
import { LandingWalkthrough } from "@/ui/landing-walkthrough";
import { MarketingIntro, MarketingReveal } from "@/ui/marketing-motion";
import { mockupRim, mockupScreen } from "@/ui/mockup-frame";
import { VisitBackdrop } from "@/ui/visit-backdrop";
import { VisitLogo } from "@/ui/visit-logo";

const frame = "mx-auto w-full max-w-[1200px] px-4 sm:px-8 lg:px-12";
const callToAction = "group inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#984108] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";
const outlineAction = "inline-flex min-h-10 items-center justify-center rounded-lg border border-[#decfc1] bg-white px-4 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function TryDemo({ className = "" }: { className?: string }) {
  return <Link className={`${callToAction} ${className}`} href="/demo">
    Try the demo <ArrowRightIcon size={15} aria-hidden className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
  </Link>;
}

const workflowLinks = [
  { label: "Shift coverage", href: "#coverage", icon: CalendarBlankIcon },
  { label: "Briefing updates", href: "#briefing", icon: NotePencilIcon },
  { label: "Visit readiness", href: "#readiness", icon: CheckCircleIcon },
];

export default function HomePage() {
  return <>
    <div id="top" />
    <header className="sticky top-0 z-40 border-b border-[#e8ded4] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex min-h-[62px] max-w-[1510px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-10">
        <div className="flex min-w-0 items-center gap-6 lg:gap-10">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight sm:text-base">
            <VisitLogo />
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-5 text-sm font-medium text-muted md:flex lg:gap-7">
            <a href="#how-it-works" className="hover:text-ink">How it works</a>
            <a href="#briefing" className="hover:text-ink">Caregiver briefing</a>
            <a href="#activity-history" className="hover:text-ink">Activity history</a>
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <GitHubLink />
          <Link href="/office/visits" className="rounded-md border border-line px-3 py-1.5 text-sm font-semibold whitespace-nowrap hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Sign in</Link>
          <TryDemo className="hidden sm:inline-flex" />
        </div>
      </div>
    </header>
    <main id="main" className="bg-white">
      <section aria-labelledby="hero-title" className="relative isolate overflow-clip border-b border-[#eaded2] bg-[#fcf5ee]">
        <VisitBackdrop />
        <MarketingIntro className={`${frame} relative pb-5 pt-9 text-center sm:pb-7 sm:pt-12 lg:pb-9 lg:pt-16`}>
          <h1 id="hero-title" className="mx-auto max-w-[1050px] text-balance font-display text-[clamp(2.5rem,5.1vw,4.3rem)] font-semibold leading-[1.015] tracking-[-0.057em]">
            Know who’s ready for the <span className="text-primary">first visit.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-md text-pretty text-[15px] leading-relaxed text-muted sm:text-base">
            See who’s covering, whether they’ve read the latest briefing, and when the visit starts.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <a href="#how-it-works" className={outlineAction}>See how it works</a>
            <TryDemo />
          </div>
        </MarketingIntro>
        <div className="relative mx-auto max-w-[1150px] px-3 pb-5 sm:px-7 sm:pb-8 min-[1240px]:max-w-[990px] min-[1240px]:px-0 min-[1440px]:max-w-[1070px]">
          <LandingWalkthrough />
        </div>
      </section>

      <nav aria-label="Explore the workflow" className="mx-auto grid max-w-[1200px] grid-cols-3 divide-x divide-[#eaded2]">
        {workflowLinks.map(({ label, href, icon: Icon }) => <a key={href} href={href}
          className="flex items-center justify-center gap-1.5 px-2 py-3 text-center text-xs font-medium leading-snug text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary sm:gap-2 sm:py-4 sm:text-sm">
          <Icon size={17} className="hidden shrink-0 text-primary sm:block" aria-hidden />{label}
        </a>)}
      </nav>

      <LandingChapters />

      <section id="activity-history" aria-labelledby="history-title" className="relative isolate scroll-mt-[62px] overflow-clip bg-[#241c17] text-[#fff8f3]">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_100%,#6c3a28bd_0%,transparent_63%)]" />
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[repeating-linear-gradient(90deg,transparent_0,transparent_19px,#ffbe8b0c_19px,#ffbe8b0c_20px)]" />
        <MarketingReveal className={`${frame} grid min-w-0 items-center gap-6 py-9 sm:py-12 md:grid-cols-[0.91fr_1.09fr] lg:gap-12 lg:py-16`}>
          <div>
            <h2 id="history-title" className="max-w-md font-display text-4xl font-semibold leading-[1.02] tracking-[-0.045em] sm:text-5xl">
              Every change leaves a trail.
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#e7cbb8] sm:text-base">
              See who took over the visit, which instructions changed, and why an earlier acknowledgment didn’t count.
            </p>
            <Link href="/demo" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#ffccaa] underline-offset-4 hover:underline">
              Replay the handoff <ArrowRightIcon size={16} aria-hidden />
            </Link>
          </div>
          <LandingAuditTrail />
        </MarketingReveal>
      </section>

      <section className={`${frame} py-8 sm:py-11 lg:py-14`} aria-labelledby="caregiver-title">
        <MarketingReveal className={`${mockupRim} bg-[#f5e7d9]`}>
          <div className={`${mockupScreen} grid min-w-0 items-center gap-4 bg-[#fcf8f3] sm:gap-0 md:grid-cols-[1fr_1fr]`}>
            <div className="relative aspect-[2.3/1] overflow-hidden">
              <Image src="/caregiver-arrival.webp" alt="Home-care worker checking her phone at a client’s front door" fill
                sizes="(min-width: 768px) 50vw, 100vw" className="object-cover object-[50%_38%]" />
            </div>
            <div className="px-4 pb-5 md:px-6 md:py-5 lg:px-8">
              <h2 id="caregiver-title" className="font-display text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">The right instructions at the door.</h2>
              <p className="mb-4 mt-2 text-sm leading-relaxed text-muted">Take the caregiver and scheduler sides of the same visit through the interactive demo.</p>
              <TryDemo />
            </div>
          </div>
        </MarketingReveal>
      </section>
    </main>
    <LandingFooter />
  </>;
}
