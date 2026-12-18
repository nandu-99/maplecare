"use client";

import { Button } from "@base-ui/react/button";
import { Tabs } from "@base-ui/react/tabs";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { sameBriefing, type BriefingContent, type BriefingField } from "@/briefing/content";
import type { Suggestions } from "@/briefing/assistant";
import { sendVisitAction, VisitActionError } from "./visit-actions";
import { briefingFields, briefingKeys, control, outlineButton, solidButton } from "./visit-presentation";

const empty: BriefingContent = { arrival: "", instructions: "", officeContact: "", sources: [] };
const tab = "min-h-10 rounded-lg px-3 text-sm font-medium text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-primary data-active:bg-surface data-active:text-ink data-active:shadow-sm";

export function BriefingEditor({ visitId, published, draft, approvedNotes, assistantEnabled, compact = false }: {
  visitId: string;
  published?: { version: number; content: BriefingContent };
  draft?: BriefingContent;
  approvedNotes: { title: string; body: string }[];
  assistantEnabled: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(draft ?? published?.content ?? empty);
  const [saved, setSaved] = useState(draft);
  const [live, setLive] = useState(published);
  const [busy, setBusy] = useState<"save" | "publish" | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  const [assistant, setAssistant] = useState<{ mode: "fixture" | "openai"; suggestions: Suggestions }>();
  const [generating, setGenerating] = useState(false);
  const [assistantError, setAssistantError] = useState("");
  const cleanValue = {
    arrival: value.arrival.trim(), instructions: value.instructions.trim(),
    officeContact: value.officeContact.trim(), sources: value.sources, evidence: value.evidence,
  };
  const same = (content?: BriefingContent) => sameBriefing(content, cleanValue);
  const changed = briefingKeys.filter((key) => (live?.content[key] ?? "") !== cleanValue[key]);

  async function generate() {
    setGenerating(true);
    setAssistant(undefined);
    setAssistantError("");
    try {
      const response = await fetch(`/api/visits/${visitId}/briefing-assist`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Couldn’t generate suggestions.");
      setAssistant(result);
    } catch (error) {
      setAssistantError(error instanceof Error && !(error instanceof TypeError)
        ? error.message : "Couldn’t generate suggestions. Keep editing or try again.");
    } finally { setGenerating(false); }
  }

  function editField(field: BriefingField, text: string) {
    setValue((current) => ({
      ...current, [field]: text, evidence: { ...current.evidence, [field]: undefined },
    }));
  }

  function applySuggestion(field: BriefingField) {
    const suggestion = assistant?.suggestions[field];
    if (suggestion?.status !== "supported" || !suggestion.text) return;
    const text = suggestion.text;
    setValue((current) => ({
      ...current, [field]: text, evidence: { ...current.evidence, [field]: suggestion.evidence },
      sources: [...new Set([...current.sources, ...suggestion.evidence.map(({ title }) => title)])],
    }));
    setFeedback({ message: `${briefingFields[field]} added to the draft. Review before saving.` });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (briefingKeys.some((key) => !cleanValue[key])) {
      setFeedback({ error: true, message: "Complete all three briefing fields." }); return;
    }
    setBusy("save");
    setFeedback(undefined);
    try {
      await sendVisitAction(visitId, { type: "save_draft", content: cleanValue });
      setSaved(cleanValue);
      setFeedback({ message: "Draft saved." });
    } catch (error) {
      setFeedback({ error: true, message: error instanceof VisitActionError ? error.message : "Couldn’t save the draft." });
    } finally { setBusy(null); }
  }

  async function publish() {
    if (busy || !same(saved) || same(live?.content)) return;
    setBusy("publish");
    setFeedback(undefined);
    try {
      const briefing = await sendVisitAction(visitId, { type: "publish", content: cleanValue });
      setLive(briefing);
      setSaved(undefined);
      setFeedback({ message: `Version ${briefing.version} published. The assigned caregiver needs to acknowledge it.` });
      router.refresh();
    } catch (error) {
      setFeedback({ error: true, message: error instanceof VisitActionError ? error.message : "Couldn’t publish the briefing." });
    } finally { setBusy(null); }
  }

  return <div className={`grid min-w-0 items-start gap-5 ${compact ? "" : "lg:grid-cols-[320px_minmax(0,1fr)]"}`}>
    <aside className="rounded-xl border border-line bg-surface p-5">
      <h2 className="font-semibold">Approved source notes</h2>
      {approvedNotes.length === 0 ? <p className="mt-3 text-sm text-muted">No approved notes are attached to this visit.</p> :
        <ul className="mt-3 space-y-3">
          {approvedNotes.map((note) => <li key={note.title} className="rounded-lg bg-canvas p-3">
            <label className="flex items-start gap-2 text-sm font-medium">
              <input className="mt-0.5 size-4 accent-primary" type="checkbox"
                disabled={!!busy || briefingKeys.some((field) => value.evidence?.[field]?.some(({ title }) => title === note.title))}
                checked={value.sources.includes(note.title)}
                onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  setValue((previous) => ({ ...previous, sources: checked ? [...previous.sources, note.title]
                    : previous.sources.filter((title) => title !== note.title) }));
                }} />
              {note.title}
            </label>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted">{note.body}</p>
          </li>)}
        </ul>}
      {assistantEnabled && <section className="mt-5 space-y-3 border-t border-line pt-4" aria-label="Briefing assistant">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Briefing assistant</h3>
          <Button className={outlineButton} disabled={generating || !approvedNotes.length} onClick={() => void generate()}>
            {generating ? "Drafting…" : "Generate suggestions"}
          </Button>
        </div>
        {assistantError && <p role="alert" className="text-sm text-attention-foreground">{assistantError}</p>}
        {assistant && <>
          <p role="status" className="text-xs text-muted">
            {assistant.mode === "fixture" ? "Local fixture preview." : "AI-generated suggestions."} Review each source before adding it.
          </p>
          <ul className="space-y-3">
            {briefingKeys.map((field) => {
              const suggestion = assistant.suggestions[field];
              return <li key={field} className="space-y-2 rounded-lg border border-line p-3 text-sm">
                <h4 className="font-semibold">{briefingFields[field]}</h4>
                {suggestion.status === "conflict" && <p className="text-attention-foreground">Conflicting directions. Ask the office to confirm.</p>}
                {suggestion.status === "missing" && <p className="text-attention-foreground">Missing from the approved notes.</p>}
                {suggestion.status === "unsupported" && <p className="text-attention-foreground">Source could not be verified. Review manually.</p>}
                {suggestion.evidence.map(({ title, quote }) =>
                  <blockquote className="border-l-2 border-line pl-2 text-muted" key={`${title}:${quote}`}>
                    <p className="whitespace-pre-wrap">{quote}</p><cite className="mt-0.5 block text-xs not-italic">{title}</cite>
                  </blockquote>)}
                {suggestion.status === "supported" && <Button className={outlineButton} disabled={!!busy}
                  onClick={() => applySuggestion(field)} aria-label={`Use suggestion for ${briefingFields[field]}`}>Use suggestion</Button>}
              </li>;
            })}
          </ul>
        </>}
      </section>}
    </aside>
    <section className="min-w-0 rounded-xl border border-line bg-surface p-5 sm:p-6" aria-label="Briefing editor">
      <form id="briefing-form" onSubmit={save}>
        <Tabs.Root defaultValue="draft">
          <Tabs.List className="mb-5 inline-flex gap-1 rounded-xl bg-canvas p-1" aria-label="Briefing views">
            <Tabs.Tab className={tab} value="draft">Draft</Tabs.Tab>
            <Tabs.Tab className={tab} value="preview">Preview & changes</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="draft" className="space-y-4">
            {briefingKeys.map((field) => <div key={field}>
              <label className="grid gap-1.5 text-sm font-medium">
                {briefingFields[field]}
                <textarea className={control} rows={field === "instructions" ? 5 : 3} required maxLength={4000} disabled={!!busy}
                  value={value[field]} onChange={(event) => editField(field, event.target.value)} />
              </label>
              {!!value.evidence?.[field]?.length && <div className="mt-1 flex items-start justify-between gap-2 text-xs text-muted">
                <details>
                  <summary className="cursor-pointer">Cited source</summary>
                  {value.evidence[field].map(({ title, quote }) =>
                    <blockquote className="mt-1 pl-2" key={`${title}:${quote}`}>{quote} · {title}</blockquote>)}
                </details>
                <button type="button" className="underline underline-offset-2" disabled={!!busy}
                  onClick={() => editField(field, value[field])}>Remove citation</button>
              </div>}
            </div>)}
          </Tabs.Panel>
          <Tabs.Panel value="preview">
            <h2 className="font-semibold">Caregiver preview</h2>
            <p className="mt-1 text-sm text-muted">{live ? `Current briefing is version ${live.version}.` : "This will be the first published briefing."}</p>
            <dl className="mt-4 grid gap-3">
              {briefingKeys.map((field) => <div key={field} className="rounded-lg border border-line p-3">
                <dt className="flex flex-wrap items-center gap-2 text-sm font-semibold">{briefingFields[field]}
                  {changed.includes(field) && <span className="rounded bg-attention px-1.5 py-0.5 text-xs text-attention-foreground">{live ? "Changed" : "New"}</span>}
                </dt>
                {live && changed.includes(field) && <dd className="mt-1 text-sm text-muted"><span className="font-medium">Previously </span>{live.content[field]}</dd>}
                <dd className="mt-1 whitespace-pre-wrap text-sm">{cleanValue[field] || "Awaiting instructions"}</dd>
              </div>)}
            </dl>
            {value.sources.length > 0 && <p className="mt-3 text-sm text-muted">Sources · {value.sources.join(", ")}</p>}
          </Tabs.Panel>
        </Tabs.Root>
      </form>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-md text-sm text-muted" role={feedback?.error ? "alert" : "status"}>
          {feedback?.message ?? (saved && same(saved) ? "Draft saved and ready to review." : "Save your draft before publishing.")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button className={outlineButton} type="submit" form="briefing-form" disabled={!!busy || same(saved) || same(live?.content)}>
            {busy === "save" ? "Saving…" : "Save draft"}
          </Button>
          <Button className={solidButton} onClick={() => void publish()} disabled={!!busy || !same(saved) || same(live?.content)}>
            {busy === "publish" ? "Publishing…" : "Publish briefing"}
          </Button>
        </div>
      </div>
    </section>
  </div>;
}
