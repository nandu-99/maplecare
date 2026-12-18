"use client";

import { Button } from "@base-ui/react/button";
import { Tabs } from "@base-ui/react/tabs";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowCounterClockwise";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { MotionConfig, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import {
  newAssignment, originalBriefing, replacement, revision, scenarioStart, summarizeDemo, validAck, type DemoEvent,
} from "./demo-visit";
import { mockupRim } from "./mockup-frame";
import { CaregiverPreview, OfficePreview } from "./product-preview";
import { readinessLabels, solidButton } from "./visit-presentation";

type PreviewRole = "scheduler" | "caregiver";

const steps: readonly {
  label: string;
  title: string;
  description: string;
  action: string;
  view: PreviewRole;
  result: string;
  event?: DemoEvent;
}[] = [
  {
    label: "Find coverage",
    title: "Assign a replacement",
    description: "Maya called out 30 minutes before Eleanor’s visit. Assign Jordan so the visit has coverage.",
    action: "Assign Jordan",
    view: "scheduler",
    event: replacement,
    result: "Jordan accepted the shift and received briefing version 1.",
  },
  {
    label: "Go offline",
    title: "Read the briefing offline",
    description: "Jordan reads version 1 while offline. Save the acknowledgment on Jordan’s device so it can sync later.",
    action: "Capture offline acknowledgment",
    view: "caregiver",
    result: "Version 1 was acknowledged on Jordan’s device and is waiting to sync.",
  },
  {
    label: "Update briefing",
    title: "Publish the new arrival instructions",
    description: "Eleanor’s family asks Jordan to use the side entrance. Publish the change from the scheduler view.",
    action: "Publish revised briefing",
    view: "scheduler",
    event: revision,
    result: "Version 2 is now current. Jordan’s saved acknowledgment still refers to version 1.",
  },
  {
    label: "Sync response",
    title: "Send the saved acknowledgment",
    description: "Jordan reconnects. Send the acknowledgment saved earlier and see how the scheduler handles an older version.",
    action: "Send offline acknowledgment",
    view: "caregiver",
    event: {
      type: "acknowledgment_rejected",
      detail: { submittedAssignmentId: newAssignment, submittedBriefingId: originalBriefing },
      time: "8:41",
      label: "Earlier acknowledgment didn’t count",
    },
    result: "Earlier acknowledgment rejected. The office is still waiting for Jordan to read version 2.",
  },
  {
    label: "Confirm update",
    title: "Acknowledge the current briefing",
    description: "Jordan now sees the side entrance instructions. Confirm that Jordan has read version 2.",
    action: "I’ve read this",
    view: "caregiver",
    event: validAck,
    result: "Jordan acknowledged version 2. Eleanor’s visit is ready.",
  },
  {
    label: "Clock in",
    title: "Record the start of the visit",
    description: "Jordan has arrived. Record the clock-in so the office can see when the visit began.",
    action: "Record clock-in",
    view: "scheduler",
    event: {
      type: "attendance_updated",
      detail: { startedAt: "2030-01-10T09:00:00Z" },
      time: "9:00",
      label: "Jordan clocked in",
    },
    result: "Jordan clocked in at 9:00 AM. The scheduler shows both readiness and attendance.",
  },
];

const previewTab = "flex-1 rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-active:bg-white data-active:text-ink data-active:shadow-sm";

export function DemoSandbox() {
  const [completed, setCompleted] = useState(0);
  const [viewOverride, setViewOverride] = useState<PreviewRole>();
  const [reset, setReset] = useState(false);
  const finishedHeading = useRef<HTMLHeadingElement>(null);
  const step = steps[completed];
  const activeView = viewOverride ?? step?.view ?? "scheduler";
  const summary = summarizeDemo([
    ...scenarioStart,
    ...steps.slice(0, completed).flatMap(({ event }) => event ? [event] : []),
  ]);
  const feedback = steps[completed - 1]?.result ?? (reset ? "Scenario reset. Assign Jordan to begin." : "");

  useEffect(() => {
    if (!step) finishedHeading.current?.focus();
  }, [step]);

  return <MotionConfig reducedMotion="user">
    <section aria-labelledby="demo-progress" className="rounded-2xl border border-line bg-white px-4 py-4 shadow-[0_6px_20px_-16px_#52352155] sm:px-6 sm:py-5">
      <div className="flex items-center justify-between gap-4">
        <h2 id="demo-progress" className="text-sm font-semibold">{step ? `Step ${completed + 1} of ${steps.length}` : `All ${steps.length} steps complete`}</h2>
        <Button className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
          onClick={() => { setCompleted(0); setViewOverride(undefined); setReset(true); }}>
          <ArrowCounterClockwiseIcon size={15} aria-hidden /> Reset scenario
        </Button>
      </div>
      <ol aria-label="Handoff steps" className="mt-2 grid grid-cols-6 gap-1.5 sm:mt-3 sm:gap-3">
        {steps.map(({ label }, index) => {
          const done = index < completed;
          const current = index === completed;
          return <li key={label} aria-current={current ? "step" : undefined} aria-disabled={!done && !current ? true : undefined}>
            <div aria-hidden className={`h-1.5 rounded-full ${done ? "bg-[#367653]" : current ? "bg-brand" : "bg-[#ede7e1]"}`} />
            <span className={`sr-only sm:not-sr-only sm:mt-2 sm:flex sm:items-center sm:gap-1 sm:text-xs ${current ? "font-semibold text-primary" : "text-muted"}`}>
              {done && <CheckIcon size={12} className="shrink-0 text-ready-foreground" aria-hidden />}
              {label}{done && <span className="sr-only">, complete</span>}
              {!done && !current && <span className="sr-only">, locked</span>}
            </span>
          </li>;
        })}
      </ol>
    </section>

    <div className="mt-4 grid min-w-0 items-start gap-4 md:grid-cols-[1fr_1.1fr] lg:mt-6 lg:gap-6">
      <section aria-labelledby="demo-task" className="min-w-0 overflow-hidden rounded-2xl border border-[#e9d9cb] bg-white">
        <div className="px-5 py-6 sm:px-7 sm:py-8">
          <p className="mb-2 text-xs font-semibold text-primary">{step ? "Your next action" : "Handoff complete"}</p>
          <h2 id="demo-task" ref={finishedHeading} tabIndex={step ? undefined : -1}
            className="font-display text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.045em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            {step?.title ?? "Eleanor’s visit is underway"}
          </h2>
          <p className="mb-5 mt-3 max-w-sm text-sm leading-relaxed text-muted">
            {step?.description ?? "The office has a replacement caregiver, confirmation that Jordan read the latest briefing, and a recorded start time."}
          </p>
          {step && <Button className={`${solidButton} min-h-11 w-full justify-between text-left sm:w-auto sm:gap-4`}
            onClick={() => { setCompleted(completed + 1); setViewOverride(undefined); }}>
            {step.action} <ArrowRightIcon size={16} className="shrink-0" aria-hidden />
          </Button>}
        </div>
        <div role="status" className="border-t border-[#eee5dc] bg-[#fcf8f3] px-5 py-4 text-sm sm:px-7">
          <p className="font-semibold">{readinessLabels[summary.readiness]}<span className="sr-only">.</span></p>
          {feedback && <p className="mt-1 leading-relaxed text-muted">{feedback}</p>}
        </div>
      </section>

      <Tabs.Root value={activeView} onValueChange={(value) => setViewOverride(value as PreviewRole)}
        className={`${mockupRim} min-w-0`}>
        <Tabs.List aria-label="Visit preview" className="mb-2 flex gap-1 rounded-lg bg-[#f1ebe4] p-1">
          <Tabs.Tab value="scheduler" className={previewTab}>Scheduler</Tabs.Tab>
          <Tabs.Tab value="caregiver" className={previewTab}>Caregiver</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="scheduler" className="rounded-[14px] focus-visible:outline-2 focus-visible:outline-primary">
          <motion.div key={completed} initial={{ opacity: 0.75 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
            <OfficePreview summary={summary} />
          </motion.div>
        </Tabs.Panel>
        <Tabs.Panel value="caregiver" className="rounded-[14px] focus-visible:outline-2 focus-visible:outline-primary">
          <motion.div key={completed} initial={{ opacity: 0.75 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
            <CaregiverPreview summary={summary} readOnly />
          </motion.div>
        </Tabs.Panel>
      </Tabs.Root>
    </div>
  </MotionConfig>;
}
