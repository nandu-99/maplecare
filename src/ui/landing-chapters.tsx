"use client";

import { ArrowRightIcon } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { CalendarBlankIcon } from "@phosphor-icons/react/dist/csr/CalendarBlank";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { NotePencilIcon } from "@phosphor-icons/react/dist/csr/NotePencil";
import { useEffect, useState } from "react";
import { replacement, revision, scenarioStart, summarizeDemo } from "./demo-visit";
import { SchedulerStage } from "./landing-walkthrough";
import { MarketingReveal } from "./marketing-motion";
import { mockupRim, mockupScreen } from "./mockup-frame";
import { CaregiverPreview } from "./product-preview";

const chapters = [
  { id: "coverage", label: "Coverage", icon: CalendarBlankIcon },
  { id: "briefing", label: "Briefing updates", icon: NotePencilIcon },
  { id: "readiness", label: "Readiness", icon: CheckCircleIcon },
] as const;

const covered = summarizeDemo([...scenarioStart, replacement]);
const updated = summarizeDemo([...scenarioStart, replacement, revision]);

export function LandingChapters() {
  const [active, setActive] = useState<(typeof chapters)[number]["id"]>("coverage");
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const chapter = chapters.find(({ id }) => id === entry.target.id);
        if (chapter) setActive(chapter.id);
      }
    }, { rootMargin: "-22% 0px -55% 0px" });
    for (const { id } of chapters) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, []);

  return <section id="how-it-works" className="scroll-mt-20 border-y border-[#eaded2] bg-white">
    <div className="mx-auto max-w-[1200px]">
      <div className="border-b border-[#eaded2] px-4 py-9 sm:px-8 sm:py-13 lg:px-12">
        <MarketingReveal>
          <h2 className="max-w-3xl font-display text-3xl font-semibold leading-[1.06] tracking-[-0.041em] sm:text-5xl">
            A first visit has a lot of moving parts. <span className="text-[#796656]">Give the office one place to see them.</span>
          </h2>
        </MarketingReveal>
      </div>
      <div className="grid lg:grid-cols-[202px_minmax(0,1fr)]">
        <aside className="sticky top-[62px] z-20 border-b border-[#eaded2] bg-[#fcf9f5] lg:top-[93px] lg:z-0 lg:self-start lg:border-b-0 lg:bg-white">
          <nav aria-label="Workflow chapters" className="flex gap-1 px-3 py-2 sm:px-6 lg:block lg:px-4 lg:py-5">
            {chapters.map(({ id, label, icon: Icon }) => <a key={id} href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              className={`flex min-w-0 items-center gap-2 rounded-md px-2 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-primary sm:px-3 sm:text-sm ${active === id ? "bg-attention text-attention-foreground" : "text-muted hover:bg-canvas hover:text-ink"}`}>
              <Icon size={16} className="hidden shrink-0 sm:block" aria-hidden /> {label}
            </a>)}
          </nav>
        </aside>
        <div className="min-w-0 lg:border-l lg:border-[#eaded2]">
          <article id="coverage" className="scroll-mt-[114px] border-b border-[#eaded2] sm:scroll-mt-[120px] lg:scroll-mt-[65px]">
            <MarketingReveal className="px-4 pb-4 pt-6 sm:px-7 sm:pb-5 sm:pt-8 lg:px-10">
              <h3 className="max-w-[28rem] font-display text-2xl font-semibold tracking-tight sm:text-[29px]">When a caregiver cancels, see where the visit stands.</h3>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">See the replacement, the open blocker, and the activity that led there in the first-visit queue.</p>
            </MarketingReveal>
            <div className="border-t border-[#efe2d5] bg-[#fbf1e8] px-3 py-4 sm:p-7 lg:px-10">
              <MarketingReveal className={mockupRim}>
                <div className={mockupScreen}><SchedulerStage summary={covered} /></div>
              </MarketingReveal>
            </div>
          </article>
          <article id="briefing" className="scroll-mt-[114px] border-b border-[#eaded2] sm:scroll-mt-[120px] lg:scroll-mt-[65px]">
            <MarketingReveal className="px-4 pb-4 pt-6 sm:px-7 sm:pb-5 sm:pt-8 lg:px-10">
              <h3 className="font-display text-2xl font-semibold tracking-tight sm:text-[29px]">A change at the office reaches the right caregiver.</h3>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">Coordinators publish the update. The assigned caregiver sees the current instructions and can ask the office if something is unclear.</p>
            </MarketingReveal>
            <div className="border-t border-[#efe2d5] bg-[#faf5ee] px-3 py-4 sm:p-7 lg:px-10">
              <MarketingReveal className="grid min-w-0 items-center gap-3 sm:grid-cols-[1fr_auto_1fr] sm:gap-4">
                <div className={mockupRim}>
                  <div className={`${mockupScreen} p-4`}>
                    <h4 className="text-sm font-semibold">Coordinator review</h4>
                    <div className="mt-3 rounded-lg bg-canvas p-3 text-xs text-muted">
                      <p className="font-semibold text-ink">Approved source note</p>
                      <p className="mt-1">The family asks Jordan to use the side entrance and ring the bell marked Unit B.</p>
                    </div>
                    <p className="mt-3 text-xs font-medium text-primary">Published in version 2</p>
                  </div>
                </div>
                <span className="hidden rounded-full border border-[#ead7c4] bg-white p-2 text-primary sm:inline-flex" aria-hidden><ArrowRightIcon size={17} /></span>
                <div className={mockupRim}>
                  <div className={mockupScreen}><CaregiverPreview summary={updated} /></div>
                </div>
              </MarketingReveal>
            </div>
          </article>
          <article id="readiness" className="scroll-mt-[114px] sm:scroll-mt-[120px] lg:scroll-mt-[65px]">
            <MarketingReveal className="grid items-start gap-4 px-4 py-6 sm:grid-cols-[1.15fr_0.85fr] sm:px-7 sm:py-8 lg:gap-8 lg:px-10">
              <div>
                <h3 className="font-display text-2xl font-semibold tracking-tight sm:text-[29px]">Know what’s ready before the visit starts.</h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">The office can confirm the current briefing was read and see when the caregiver clocks in.</p>
              </div>
              <div className={`${mockupRim} bg-[#f5e9df]`}>
                <div className={`${mockupScreen} p-4`}>
                  <p className="mb-2 text-sm font-semibold">Eleanor P. · 9:00 AM</p>
                  <p className="mb-2 flex items-center gap-2 text-xs font-medium text-ready-foreground"><CheckCircleIcon size={16} weight="fill" aria-hidden /> Version 2 acknowledged</p>
                  <p className="flex items-center gap-2 text-xs text-muted"><CalendarBlankIcon size={16} aria-hidden /> Jordan clocked in</p>
                </div>
              </div>
            </MarketingReveal>
          </article>
        </div>
      </div>
    </div>
  </section>;
}
