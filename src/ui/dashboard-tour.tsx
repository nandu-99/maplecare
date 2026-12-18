"use client";

import { Button } from "@base-ui/react/button";
import { CompassIcon } from "@phosphor-icons/react/dist/csr/Compass";
import { driver, type DriveStep } from "driver.js";
import { useEffect, useRef } from "react";
import "driver.js/dist/driver.css";
import { outlineButton } from "./visit-presentation";

const tourStyle = [
  "w-[300px]! max-w-[calc(100vw-1.25rem)]! rounded-2xl! bg-white! px-4! py-4! font-sans! text-ink! shadow-xl!",
  "[&_.driver-popover-title]:pr-6! [&_.driver-popover-title]:font-display! [&_.driver-popover-title]:text-xl! [&_.driver-popover-title]:font-semibold!",
  "[&_.driver-popover-description]:text-sm! [&_.driver-popover-description]:leading-relaxed! [&_.driver-popover-description]:text-muted!",
  "[&_.driver-popover-footer]:mt-4! [&_.driver-popover-progress-text]:text-xs! [&_.driver-popover-progress-text]:text-muted!",
  "[&_.driver-popover-footer_button]:rounded-md! [&_.driver-popover-footer_button]:px-3! [&_.driver-popover-footer_button]:py-2! [&_.driver-popover-footer_button]:font-sans! [&_.driver-popover-footer_button]:[text-shadow:none]!",
  "[&_.driver-popover-next-btn]:border-primary! [&_.driver-popover-next-btn]:bg-primary! [&_.driver-popover-next-btn]:text-white!",
  "[&_.driver-popover-close-btn]:text-muted!",
].join(" ");

export function DashboardTour({ role }: { role: "admin" | "office" | "caregiver" }) {
  const instance = useRef<ReturnType<typeof driver> | null>(null);
  useEffect(() => () => {
    instance.current?.destroy();
  }, [role]);

  function start() {
    const caregiver = role === "caregiver";
    const steps: DriveStep[] = [
      {
        element: "#workspace-navigation",
        popover: {
          title: "Find your way around",
          description: caregiver
            ? "Your visits shows the visits assigned to you. Back to home returns to the landing page."
            : role === "admin"
              ? "Visits is your handoff queue. Reports summarizes past handoffs, and Settings manages agency policy and team access."
              : "Visits is your handoff queue. Reports shows which visits were acknowledged on time or needed follow-up.",
          side: "right",
          align: "start",
        },
      },
      {
        element: "#visit-readiness-summary",
        popover: {
          title: "See what needs attention",
          description: "Select a count to filter the queue. Ready means the assigned caregiver acknowledged the latest briefing and has no unresolved questions.",
          side: "bottom",
        },
      },
      {
        element: "#visit-filters",
        popover: {
          title: "Narrow the queue",
          description: caregiver
            ? "Choose a visit date, then select Apply filters. Clear brings back your full list."
            : "Choose a visit date or readiness status, then select Apply filters. Clear brings back the full queue.",
          side: "bottom",
        },
      },
      {
        element: "[data-tour-visit]",
        popover: {
          title: "Open a visit",
          description: caregiver
            ? "After the tour, select a visit row to read the briefing in the right drawer. From there you can acknowledge the current version or ask the office a question."
            : "After the tour, select a visit row to open its right drawer. You can assign a caregiver, open the briefing editor, or review the activity history.",
          side: "bottom",
        },
      },
      {
        element: "#visit-empty-state",
        popover: {
          title: "Find a visit to open",
          description: "If filters hide the visits you want, clear them and try again. A visit row opens its details in the right drawer.",
          side: "top",
        },
      },
    ];

    instance.current = driver({
      steps: steps.filter(({ element }) => typeof element === "string" && document.querySelector(element)),
      animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      showProgress: true,
      progressText: "Step {{current}} of {{total}}",
      prevBtnText: "Back",
      doneBtnText: "Done",
      overlayColor: "#241c17",
      overlayOpacity: 0.54,
      stagePadding: 5,
      stageRadius: 10,
      disableActiveInteraction: true,
      popoverClass: tourStyle,
    });
    instance.current.drive();
  }

  return <Button type="button" onClick={start} className={`${outlineButton} w-fit shrink-0`}>
    <CompassIcon size={17} className="text-primary" aria-hidden /> Take a tour
  </Button>;
}
