"use client";

import { Tabs } from "@base-ui/react/tabs";
import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/csr/ArrowsLeftRight";
import { BellRingingIcon } from "@phosphor-icons/react/dist/csr/BellRinging";
import { CalendarBlankIcon } from "@phosphor-icons/react/dist/csr/CalendarBlank";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { ClockIcon } from "@phosphor-icons/react/dist/csr/Clock";
import { NotePencilIcon } from "@phosphor-icons/react/dist/csr/NotePencil";
import { PauseIcon } from "@phosphor-icons/react/dist/csr/Pause";
import { PlayIcon } from "@phosphor-icons/react/dist/csr/Play";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { replacement, revision, scenarioStart, summarizeDemo, validAck, type DemoSummary } from "./demo-visit";
import { HandoffStatus } from "./handoff-status";
import { ReadinessMark } from "./readiness-mark";
import { readinessLabels } from "./visit-presentation";

const steps = [
  { id: "callout", title: "Caregiver called out", note: "Maya cancels 30 minutes before the visit.", icon: WarningCircleIcon,
    summary: summarizeDemo(scenarioStart), duration: 1600 },
  { id: "replace", title: "Caregiver replaced", note: "Jordan accepts the shift and gets the briefing.", icon: ArrowsLeftRightIcon,
    summary: summarizeDemo([...scenarioStart, replacement]), duration: 2300 },
  { id: "update", title: "Briefing updated", note: "The family changes the entrance instructions.", icon: NotePencilIcon,
    summary: summarizeDemo([...scenarioStart, replacement, revision]), duration: 2400 },
  { id: "ready", title: "Visit ready", note: "Jordan reads and acknowledges the new version.", icon: CheckCircleIcon,
    summary: summarizeDemo([...scenarioStart, replacement, revision, validAck]), duration: 0 },
] as const;

const exampleRows = [
  { time: "10:30", name: "Robert M.", caregiver: "Luis R.", status: "ready" },
  { time: "1:00", name: "Helen W.", caregiver: "Nina D.", status: "acknowledgment_pending" },
] as const;

const viewTab = "flex-1 rounded-md px-3 py-2 text-sm font-medium text-muted focus-visible:outline-2 focus-visible:outline-primary data-active:bg-white data-active:text-ink data-active:shadow-sm";
const enter = { duration: 0.38, ease: [0.22, 1, 0.36, 1] } as const;

export function SchedulerStage({ summary }: { summary: DemoSummary }) {
  return <section aria-label="Scheduler view" className="min-w-0 bg-white">
    <div className="flex items-center justify-between gap-2 px-4 py-4 sm:px-6">
      <div><h2 className="text-lg font-semibold tracking-tight sm:text-xl">First visits</h2>
        <p className="mt-0.5 text-xs text-muted">Today’s caregiver handoffs</p></div>
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line px-2 py-1 text-xs font-medium text-muted">
        <CalendarBlankIcon size={14} aria-hidden /> Today
      </span>
    </div>
    <table className="w-full table-fixed text-left text-xs sm:text-[13px]">
      <thead className="border-y border-line bg-canvas text-xs text-muted"><tr>
        <th className="w-[20%] py-2.5 pl-3 font-medium sm:pl-6" scope="col">Time</th>
        <th className="w-[37%] px-1 py-2.5 font-medium sm:w-[27%]" scope="col">Client</th>
        <th className="hidden w-[23%] px-2 py-2.5 font-medium sm:table-cell" scope="col">Caregiver</th>
        <th className="px-1 py-2.5 font-medium sm:px-2" scope="col">Readiness</th>
      </tr></thead>
      <tbody className="divide-y divide-line">
        <tr className="bg-attention/85">
          <td className="py-3.5 pl-3 font-medium tabular-nums sm:pl-6">9:00 AM</td>
          <td className="px-1 py-3.5 font-semibold">Eleanor P.
            <span className="mt-1 block text-[11px] font-normal text-muted sm:hidden">{summary.caregiver ?? "Unassigned"}</span>
          </td>
          <td className="hidden px-2 py-3.5 sm:table-cell"><motion.span className="inline-block"
            initial={{ opacity: 0.25, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={enter}>{summary.caregiver ?? "Unassigned"}</motion.span></td>
          <td className="px-1 py-3.5 sm:px-2"><motion.div initial={{ opacity: 0.3, scale: 0.88 }} animate={{ opacity: 1, scale: 1 }}
            transition={enter} className="w-fit"><ReadinessMark status={summary.readiness} /></motion.div></td>
        </tr>
        {exampleRows.map((row) => <tr key={row.name}>
          <td className="py-3 pl-3 text-muted tabular-nums sm:pl-6">{row.time}</td>
          <td className="px-1 py-3">{row.name}</td>
          <td className="hidden px-2 py-3 text-muted sm:table-cell">{row.caregiver}</td>
          <td className="px-1 py-3 sm:px-2"><ReadinessMark status={row.status} /></td>
        </tr>)}
      </tbody>
    </table>
    <div className="border-t border-line px-4 pb-4 pt-3 sm:px-6">
      <h3 className="mb-2 text-xs font-semibold">Eleanor’s activity</h3>
      <ul className="space-y-1.5">{summary.feed.map(({ label, time }, index) => <motion.li key={label}
        initial={index === 0 ? { opacity: 0, x: -6 } : false} animate={{ opacity: 1, x: 0 }} transition={enter}
        className="flex items-center gap-2 text-xs">
        <span className={`size-1.5 shrink-0 rounded-full ${index === 0 ? "bg-brand" : "bg-line"}`} aria-hidden />
        <span className="text-muted tabular-nums">{time}</span><span>{label}</span>
      </motion.li>)}</ul>
    </div>
  </section>;
}

function CaregiverStage({ summary }: { summary: DemoSummary }) {
  const ready = summary.readiness === "ready";
  return <section aria-label="Caregiver view" className="h-full min-w-0 bg-canvas/65 px-4 py-4 sm:px-5">
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">Caregiver briefing</h3><span className="rounded border border-line bg-white px-2 py-0.5 text-xs text-muted">Version {summary.version}</span>
    </div>
    <div className="overflow-hidden rounded-lg border border-line bg-white">
      <div className="px-3.5 py-3">
        <p className="text-sm font-semibold">Eleanor P.</p>
        <p className="mt-0.5 text-xs text-muted">9:00 AM · {summary.caregiver ?? "Awaiting a caregiver"}</p>
      </div>
      {summary.version === 2 && <motion.p initial={{ opacity: 0, x: 5 }} animate={{ opacity: 1, x: 0 }} transition={enter}
        className="border-y border-[#f4dfce] bg-attention px-3.5 py-2 text-xs font-medium text-attention-foreground">Arrival instructions changed</motion.p>}
      <motion.div initial={{ opacity: 0.35, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={enter} className="space-y-1 border-t border-line px-3.5 py-3">
        <p className="text-xs font-semibold">Arrival instructions</p>
        <p className="text-xs leading-relaxed text-muted">{summary.content.arrival}</p>
      </motion.div>
      <div className="border-t border-line px-3.5 py-2.5">
        <HandoffStatus status={summary.readiness} attendance="Visit not started" />
      </div>
    </div>
    <motion.div initial={{ opacity: 0.35, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...enter, delay: 0.12 }}
      className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${ready ? "border-[#cbe3d4] bg-ready text-ready-foreground" : "border-[#f4dfce] bg-attention text-attention-foreground"}`}>
      {ready ? <CheckCircleIcon size={17} className="shrink-0" weight="fill" aria-hidden /> : <ClockIcon size={17} className="shrink-0" aria-hidden />}
      <span><strong className="block">{ready ? "Acknowledged by Jordan" : summary.caregiver ? "Waiting for Jordan" : "Coverage needed"}</strong>
        {ready ? "Version 2 confirmed at 8:43 AM." : summary.caregiver ? "The office will see when Jordan reads it." : "The office is finding a replacement."}</span>
    </motion.div>
  </section>;
}

export function LandingWalkthrough() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const [manualPlayback, setManualPlayback] = useState(false);
  const step = steps[active];
  const playing = autoplay && (!reduce || manualPlayback) && step.duration > 0;
  useEffect(() => {
    if (!playing) return;
    const timeout = window.setTimeout(() => setActive((current) => Math.min(current + 1, steps.length - 1)), step.duration);
    return () => window.clearTimeout(timeout);
  }, [active, playing, step.duration]);

  function togglePlayback() {
    if (playing) { setAutoplay(false); return; }
    if (active === steps.length - 1) setActive(0);
    setManualPlayback(true);
    setAutoplay(true);
  }

  return <MotionConfig reducedMotion="user">
    <Tabs.Root value={step.id} onValueChange={(value) => {
      const index = steps.findIndex(({ id }) => id === value);
      if (index >= 0) { setActive(index); setAutoplay(false); }
    }} className="relative isolate min-w-0">
      <motion.div initial={{ opacity: 0.65, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 rounded-[15px] bg-white shadow-[0_35px_72px_-37px_#7b422870] ring-[5px] ring-white/65 outline outline-white/90 outline-offset-[5px]">
        <div className="overflow-hidden rounded-[15px] border border-[#ddd1c6]">
          <div className="flex items-center justify-between gap-3 border-b border-line bg-[#f8f5f2] px-3.5 py-2.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2 text-sm font-semibold">
              <span className="grid size-7 shrink-0 place-items-center rounded-md bg-attention text-primary"><CalendarBlankIcon size={16} aria-hidden /></span>
              <span className="truncate">Juniper Home Care</span>
            </div>
            <button type="button" onClick={togglePlayback}
              className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#ded8d2] bg-white px-2.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              {playing ? <PauseIcon weight="fill" size={13} aria-hidden /> : <PlayIcon weight="fill" size={13} aria-hidden />}
              {playing ? "Pause preview" : active === steps.length - 1 ? "Replay preview" : "Play preview"}
            </button>
          </div>
          {steps.map((item) => <Tabs.Panel key={item.id} value={item.id} className="min-w-0 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary">
            {item.id === step.id && <>
              <p className="sr-only" role="status" aria-live={playing ? "off" : "polite"}>{item.title}. {readinessLabels[item.summary.readiness]}.</p>
              <div className="hidden min-w-0 items-stretch md:grid md:grid-cols-[1fr_minmax(265px,33%)] md:divide-x md:divide-line">
                <SchedulerStage summary={item.summary} />
                <CaregiverStage summary={item.summary} />
              </div>
              <div className="md:hidden">
                <Tabs.Root defaultValue="office">
                  <Tabs.List className="mx-3 mt-3 flex rounded-lg bg-canvas p-1" aria-label="Preview role">
                    <Tabs.Tab className={viewTab} value="office">Scheduler</Tabs.Tab>
                    <Tabs.Tab className={viewTab} value="caregiver">Caregiver</Tabs.Tab>
                  </Tabs.List>
                  <Tabs.Panel value="office"><SchedulerStage summary={item.summary} /></Tabs.Panel>
                  <Tabs.Panel value="caregiver"><CaregiverStage summary={item.summary} /></Tabs.Panel>
                </Tabs.Root>
              </div>
            </>}
          </Tabs.Panel>)}
          <Tabs.List className="grid grid-cols-2 border-t border-line bg-white sm:grid-cols-4" aria-label="Visit walkthrough steps">
            {steps.map(({ id, title, note, icon: Icon, duration }, index) => <Tabs.Tab key={id} value={id} aria-label={title}
              className="group relative flex min-w-0 flex-col gap-1 border-b border-r border-line px-3 py-3 text-left transition-colors outline-none hover:bg-canvas focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary data-active:bg-attention/65 sm:border-b-0 sm:px-4">
              <span className="flex items-center gap-1.5 text-xs font-semibold sm:text-sm"><Icon size={15} className="shrink-0 text-primary" aria-hidden /> {title}</span>
              <span className="hidden text-xs leading-relaxed text-muted lg:block">{note}</span>
              {index === active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#f1d9c6]" aria-hidden>
                {playing ? <motion.span key={id} className="block h-full origin-left bg-brand" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                  transition={{ duration: duration / 1000, ease: "linear" }} /> : <span className="block h-full bg-brand" />}
              </span>}
            </Tabs.Tab>)}
          </Tabs.List>
        </div>
      </motion.div>
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden min-[1320px]:block">
        <AnimatePresence>
          {active > 0 && <motion.div key="assignment-panel" initial={{ opacity: 0, x: 20, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }} exit={{ opacity: 0, x: 14 }} transition={enter}
            className="absolute -left-[127px] bottom-[96px] z-20 w-[154px] rounded-[11px] border border-[#655348] bg-[#322a25] p-3 text-[#fff8f1] shadow-[0_16px_34px_-16px_#3e251f95] ring-4 ring-white/45 outline outline-white/70 outline-offset-4 min-[1440px]:-left-[148px] min-[1440px]:w-[175px]">
            <span className="mb-2 flex items-center gap-1.5 text-[10px] font-medium text-[#f5c7a0]"><BellRingingIcon size={13} /> Coverage update</span>
            <p className="text-xs font-semibold">Jordan accepted</p>
            <p className="mt-1 text-[10px] text-[#e0cbbd]">Eleanor P. · 9:00 AM</p>
          </motion.div>}
          {active > 1 && <motion.div key="briefing-panel" initial={{ opacity: 0, x: -20, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }} exit={{ opacity: 0, x: -14 }} transition={{ ...enter, delay: 0.12 }}
            className="absolute -right-[130px] top-[115px] z-20 w-[158px] rounded-[11px] border border-[#ebd8c7] bg-[#fffaf5] p-3 shadow-[0_16px_32px_-15px_#6a3e3060] ring-4 ring-white/55 outline outline-white/85 outline-offset-4 min-[1440px]:-right-[144px] min-[1440px]:w-[172px]">
            <span className="mb-2 flex items-center gap-1.5 text-[10px] font-medium text-primary"><NotePencilIcon size={13} /> Version 2</span>
            <p className="text-xs font-semibold">Entrance updated</p>
            <p className="mt-1 text-[10px] text-muted">{active === 3 ? "Jordan acknowledged at 8:43." : "Use the side entrance."}</p>
          </motion.div>}
        </AnimatePresence>
      </div>
    </Tabs.Root>
  </MotionConfig>;
}
