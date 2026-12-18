"use client";

import { Button } from "@base-ui/react/button";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { z } from "zod";
import type { simulatorInput } from "@/server/provider-input";
import { outlineButton, solidButton } from "./visit-presentation";

type Command = z.infer<typeof simulatorInput>;
type Captured = Extract<Command, { type: "submit_offline_ack" }>;
type Delivery = Extract<Command, { type: "deliver" }>;

export function SimulationControls({ visitId, people, assignmentId, briefingId }: {
  visitId: string; people: { id: string; name: string }[]; assignmentId: string | null; briefingId: string | null;
}) {
  const router = useRouter();
  const [captured, setCaptured] = useState<Captured>();
  const [lastDelivery, setLastDelivery] = useState<Delivery>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const maya = people.find((person) => person.name === "Maya Reid");
  const jordan = people.find((person) => person.name === "Jordan Bell");

  async function send(command: Command) {
    const response = await fetch(`/api/simulator/${visitId}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "The simulator couldn’t process this step.");
    return result;
  }

  async function deliver(command: Delivery, stage?: { revision: number; snapshot: Delivery["snapshot"] }) {
    if (stage) await send({ type: "stage", ...stage });
    const result = await send(command);
    setLastDelivery(command);
    return `Provider event: ${result.outcome.replaceAll("_", " ")}.`;
  }

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage("");
    try {
      setMessage(await action());
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The simulation step failed.");
    } finally { setBusy(false); }
  }

  return <section aria-label="Scenario controls" className="rounded-xl border border-line bg-surface p-5">
    <h2 className="text-lg font-semibold">Scenario controls</h2>
    <div className="mt-4 flex flex-wrap gap-2">
      <Button className={outlineButton} disabled={busy || !assignmentId || !briefingId} onClick={() => {
        if (assignmentId && briefingId) {
          setCaptured({ type: "submit_offline_ack", assignmentId, briefingId, clientAt: new Date().toISOString() });
          setMessage("Captured the acknowledgment for the current caregiver and briefing.");
        }
      }}>Capture offline acknowledgment</Button>
      <Button className={solidButton} disabled={busy || !jordan} onClick={() => void run(() => {
        const snapshot = { stream: "assignment", caregiverId: jordan!.id } as const;
        return deliver({ type: "deliver", eventId: "jordan-replacement", revision: 2, snapshot }, { revision: 2, snapshot });
      })}>Deliver Jordan’s replacement</Button>
      <Button className={outlineButton} disabled={busy || !maya} onClick={() => void run(() =>
        deliver({ type: "deliver", eventId: "maya-delayed", revision: 1,
          snapshot: { stream: "assignment", caregiverId: maya!.id } }))}>Deliver delayed Maya event</Button>
      <Button className={outlineButton} disabled={busy || !lastDelivery}
        onClick={() => { if (lastDelivery) void run(() => deliver(lastDelivery)); }}>Repeat last provider event</Button>
      <Button className={outlineButton} disabled={busy || !maya || !jordan} onClick={() => void run(() =>
        deliver({ type: "deliver", eventId: "assignment-missing-revision", revision: null,
          snapshot: { stream: "assignment", caregiverId: maya!.id } },
        { revision: 3, snapshot: { stream: "assignment", caregiverId: jordan!.id } }))}>Reconcile unversioned event</Button>
      <Button className={outlineButton} disabled={busy || !captured} onClick={() => {
        if (captured) void run(async () => {
          const result = await send(captured);
          return result.accepted ? result.duplicate ? "Acknowledgment already recorded." : "Acknowledgment accepted."
            : `Acknowledgment rejected: ${result.reason.replaceAll("_", " ")}.`;
        });
      }}>Send captured acknowledgment</Button>
      <Button className={outlineButton} disabled={busy} onClick={() => void run(() =>
        deliver({ type: "deliver", eventId: "first-clock-in", revision: 1,
          snapshot: { stream: "attendance", startedAt: new Date().toISOString() } }))}>Record clock-in</Button>
      <Button className={outlineButton} disabled={busy} onClick={() => void run(async () => {
        const { processed } = await send({ type: "process_due_jobs" });
        if (!processed) return "No jobs are due for this visit.";
        return `Processed ${processed} ${processed === 1 ? "job" : "jobs"}. Check the visit activity for the outcomes.`;
      })}>Run due jobs</Button>
    </div>
    <p className="mt-3 min-h-5 text-sm text-muted" role="status">{message}</p>
  </section>;
}
