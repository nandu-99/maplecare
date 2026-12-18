"use client";

import { Button } from "@base-ui/react/button";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { sendVisitAction, VisitActionError } from "./visit-actions";
import { control, outlineButton } from "./visit-presentation";
import { WorkspaceSelect } from "./workspace-fields";

export function AssignmentForm({ visitId, active, people }: {
  visitId: string; active?: string; people: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = String(new FormData(event.currentTarget).get("caregiver") ?? "");
    setBusy(true);
    setMessage("");
    try {
      await sendVisitAction(visitId, { type: "assign", caregiverId: selected || null });
      setMessage(selected ? "Assignment updated." : "Assignment canceled.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof VisitActionError ? error.message : "Couldn’t save the assignment. Try again.");
    } finally { setBusy(false); }
  }

  return <form className="mt-3" onSubmit={submit}>
    <div className="flex items-end gap-2">
      <WorkspaceSelect label="Caregiver" name="caregiver" value={active ?? ""} className="flex-1" disabled={busy}
        items={[{ value: "", label: "Unassigned" }, ...people.map((person) => ({ value: person.id, label: person.name }))]} />
      <Button className={outlineButton} type="submit" disabled={busy}>Save</Button>
    </div>
    <p className="mt-1 text-sm text-muted" role="status">{message}</p>
  </form>;
}

export function ResolveQuestionForm({ visitId, questionId }: { visitId: string; questionId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const answer = String(new FormData(event.currentTarget).get("answer")).trim();
    if (!answer) { setError("Enter a reply."); return; }
    setBusy(true);
    setError("");
    try {
      await sendVisitAction(visitId, { type: "resolve_question", questionId, answer });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof VisitActionError ? cause.message : "Couldn’t send the reply. Try again.");
      setBusy(false);
    }
  }
  return <form className="mt-3 grid gap-2" onSubmit={submit}>
    <label className="grid gap-1 text-sm" htmlFor={`answer-${questionId}`}>Office reply
      <textarea className={control} id={`answer-${questionId}`} name="answer" rows={2} maxLength={4000} required disabled={busy} />
    </label>
    <Button className={`${outlineButton} justify-self-start`} type="submit" disabled={busy}>{busy ? "Sending…" : "Reply and resolve"}</Button>
    {error && <p role="alert" className="text-sm text-attention-foreground">{error}</p>}
  </form>;
}
