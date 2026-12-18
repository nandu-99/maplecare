"use client";

import { Button } from "@base-ui/react/button";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { sendVisitAction, VisitActionError } from "./visit-actions";
import { control, outlineButton } from "./visit-presentation";

export function FollowUp({ visitId }: { visitId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function send() {
    setPending(true);
    try {
      await sendVisitAction(visitId, { type: "follow_up" });
      setMessage("Follow-up queued. Use Run due jobs in the simulator to process it.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof VisitActionError ? error.message : "Couldn’t queue the follow-up.");
    } finally { setPending(false); }
  }
  return <div className="space-y-2">
    <Button className={outlineButton} disabled={pending} onClick={() => void send()}>Queue simulated follow-up</Button>
    {message && <p role="status" className="text-sm text-muted">{message}</p>}
  </div>;
}

export function ResolveIssue({ visitId, issueId }: { visitId: string; issueId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = String(new FormData(event.currentTarget).get("note")).trim();
    if (!note) { setError("Enter what the office did."); return; }
    setBusy(true);
    setError("");
    try {
      await sendVisitAction(visitId, { type: "resolve_issue", issueId, note });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof VisitActionError ? cause.message : "Couldn’t resolve the issue.");
      setBusy(false);
    }
  }
  return <form onSubmit={submit} className="grid gap-2">
    <label className="grid gap-1.5 text-sm font-medium">Resolution note
      <textarea className={control} name="note" rows={2} maxLength={4000} required disabled={busy} />
    </label>
    <Button type="submit" className={`${outlineButton} justify-self-start`} disabled={busy}>Resolve issue</Button>
    {error && <p role="alert" className="text-sm text-attention-foreground">{error}</p>}
  </form>;
}
