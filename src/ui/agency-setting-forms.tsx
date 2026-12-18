"use client";

import { Button } from "@base-ui/react/button";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { control, outlineButton, solidButton } from "./visit-presentation";
import { WorkspaceSelect } from "./workspace-fields";

async function updateSettings(path: string, payload: object) {
  const response = await fetch(path, {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error ?? "Couldn’t save the changes.");
  }
}

export function PolicyForm({ agency }: { agency: {
  id: string; timeZone: string; reminderMinutes: number; cutoffMinutes: number; escalationRecipient: string | null;
} }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const reminderMinutes = Number(data.get("reminderMinutes"));
    const cutoffMinutes = Number(data.get("cutoffMinutes"));
    if (reminderMinutes <= cutoffMinutes) {
      setMessage({ text: "Send the reminder earlier than the acknowledgment cutoff.", error: true }); return;
    }
    try {
      new Intl.DateTimeFormat("en", { timeZone: String(data.get("timeZone")).trim() });
    } catch {
      setMessage({ text: "Enter a time zone such as America/Los_Angeles or UTC.", error: true }); return;
    }
    setPending(true);
    setMessage(undefined);
    try {
      await updateSettings(`/api/agencies/${agency.id}`, {
        timeZone: String(data.get("timeZone")).trim(), reminderMinutes, cutoffMinutes,
        escalationRecipient: String(data.get("escalationRecipient")).trim() || null,
      });
      setMessage({ text: "Agency settings saved." });
      router.refresh();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Couldn’t save agency settings.", error: true });
    } finally { setPending(false); }
  }
  return <form onSubmit={save} className="grid gap-4">
    <label className="grid gap-1.5 text-sm font-medium">Agency time zone
      <input className={control} name="timeZone" defaultValue={agency.timeZone} required maxLength={100} list="time-zones" />
      <datalist id="time-zones">{["America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "America/Phoenix", "Pacific/Honolulu", "UTC"].map((value) =>
        <option value={value} key={value} />)}</datalist>
    </label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm font-medium">Reminder before visit (minutes)
        <input className={control} name="reminderMinutes" type="number" min={1} max={2880} defaultValue={agency.reminderMinutes} required />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Acknowledgment cutoff (minutes)
        <input className={control} name="cutoffMinutes" type="number" min={0} max={1440} defaultValue={agency.cutoffMinutes} required />
      </label>
    </div>
    <label className="grid gap-1.5 text-sm font-medium">Office escalation recipient
      <input className={control} name="escalationRecipient" maxLength={120} defaultValue={agency.escalationRecipient ?? ""} placeholder="Office team" />
    </label>
    <div className="flex flex-wrap items-center gap-3">
      <Button className={solidButton} type="submit" disabled={pending}>Save settings</Button>
      {message && <p role={message.error ? "alert" : "status"} className={`text-sm ${message.error ? "text-attention-foreground" : "text-muted"}`}>{message.text}</p>}
    </div>
  </form>;
}

export function MemberRoleForm({ agencyId, person }: {
  agencyId: string; person: { id: string; name: string; role: "admin" | "office" | "caregiver" };
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const role = new FormData(event.currentTarget).get("role");
    setPending(true);
    setMessage(undefined);
    try {
      await updateSettings(`/api/agencies/${agencyId}/members`, { userId: person.id, role });
      setMessage({ text: "Role saved." });
      router.refresh();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Couldn’t change the role.", error: true });
    } finally { setPending(false); }
  }
  return <form onSubmit={save} className="space-y-1">
    <div className="flex items-center gap-2">
      <WorkspaceSelect label={`Role for ${person.name}`} name="role" value={person.role} className="min-w-28" disabled={pending} hideLabel
        items={[{ value: "admin", label: "Admin" }, { value: "office", label: "Office" }, { value: "caregiver", label: "Caregiver" }]} />
      <Button className={outlineButton} type="submit" disabled={pending} aria-label={`Save role for ${person.name}`}>Save</Button>
    </div>
    {message && <p role={message.error ? "alert" : "status"} className={`text-xs ${message.error ? "text-attention-foreground" : "text-muted"}`}>{message.text}</p>}
  </form>;
}
