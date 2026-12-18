"use client";

import { Button } from "@base-ui/react/button";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { ChatCircleIcon } from "@phosphor-icons/react/dist/csr/ChatCircle";
import { get, set, update } from "idb-keyval";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { sendVisitAction, VisitActionError } from "./visit-actions";
import { control, outlineButton, solidButton } from "./visit-presentation";

type PendingAck = {
  localId: string;
  assignmentId: string;
  briefingId: string;
  clientAt: string;
};

export function CaregiverActions({ visitId, accountId, assignmentId, briefingId, acknowledged }: {
  visitId: string; accountId: string; assignmentId: string; briefingId?: string; acknowledged: boolean;
}) {
  const storageKey = `visit-ack:${accountId}:${visitId}`;
  const router = useRouter();
  const sendingRef = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState<PendingAck>();
  const [confirmed, setConfirmed] = useState<Pick<PendingAck, "assignmentId" | "briefingId">>();
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [questionOpen, setQuestionOpen] = useState(false);
  const [questionBusy, setQuestionBusy] = useState(false);
  const [questionResult, setQuestionResult] = useState<{ message: string; error?: boolean }>();

  const sync = useCallback(async (item: PendingAck, stored = true) => {
    if (sendingRef.current || !navigator.onLine) return;
    sendingRef.current = true;
    setSending(true);
    try {
      await sendVisitAction(visitId, {
        type: "acknowledge", assignmentId: item.assignmentId, briefingId: item.briefingId, clientAt: item.clientAt,
      });
      if (stored) await update<PendingAck | undefined>(storageKey, (current) =>
        current?.localId === item.localId ? undefined : current).catch(() => {});
      setPending((current) => current?.localId === item.localId ? undefined : current);
      setConfirmed({ assignmentId: item.assignmentId, briefingId: item.briefingId });
      setFeedback("Acknowledgment confirmed.");
      router.refresh();
    } catch (error) {
      if (error instanceof VisitActionError && (error.status === 409 || error.status === 404)) {
        if (stored) await update<PendingAck | undefined>(storageKey, (current) =>
          current?.localId === item.localId ? undefined : current).catch(() => {});
        setPending((current) => current?.localId === item.localId ? undefined : current);
        setFeedback(error.reason === "briefing_changed"
          ? "The briefing changed while you were offline. Review the latest version and acknowledge it again."
          : "Your assignment changed. Return to your visits to see your current assignments.");
        router.refresh();
      } else {
        setFeedback(error instanceof VisitActionError && error.status === 401
          ? "Sign in again to sync your acknowledgment."
          : stored ? "Acknowledgment is saved on this device. Retry when connected."
            : "The acknowledgment couldn’t be saved on this device. Please try again.");
        if (!stored) setPending(undefined);
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }, [router, storageKey, visitId]);

  useEffect(() => {
    let current = true;
    async function restore() {
      const item = await get<PendingAck>(storageKey).catch(() => undefined);
      if (!current) return;
      setLoaded(true);
      if (item) {
        setPending(item);
        void sync(item);
      }
    }
    function onReconnect() { void restore(); }
    function onVisible() {
      if (document.visibilityState === "visible" && navigator.onLine) { void restore(); router.refresh(); }
    }
    void restore();
    window.addEventListener("online", onReconnect);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      current = false;
      window.removeEventListener("online", onReconnect);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [storageKey, sync, router]);

  async function acknowledge() {
    if (!briefingId || !loaded || pending || sendingRef.current) return;
    const item = { localId: crypto.randomUUID(), assignmentId, briefingId, clientAt: new Date().toISOString() };
    // Reserve the button before IndexedDB resolves so a double tap cannot create a second job.
    sendingRef.current = true;
    setSending(true);
    setFeedback("");
    let stored = true;
    try {
      await set(storageKey, item);
      setPending(item);
    } catch {
      stored = false;
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
    if (!navigator.onLine) {
      if (!stored) {
        setPending(undefined);
        setFeedback("This device couldn’t save the acknowledgment. Try again when connected.");
      }
      return;
    }
    await sync(item, stored);
  }

  async function askQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = String(new FormData(event.currentTarget).get("body")).trim();
    if (!body) { setQuestionResult({ error: true, message: "Enter your question." }); return; }
    setQuestionBusy(true);
    setQuestionResult(undefined);
    try {
      await sendVisitAction(visitId, { type: "ask_question", assignmentId, body });
      setQuestionOpen(false);
      setQuestionResult({ message: "Question sent to the office." });
      router.refresh();
    } catch (error) {
      setQuestionResult({ error: true, message: error instanceof VisitActionError
        ? error.message : "Couldn’t send the question. Reconnect and try again." });
    } finally { setQuestionBusy(false); }
  }

  const confirmedCurrent = acknowledged ||
    (confirmed?.assignmentId === assignmentId && confirmed.briefingId === briefingId);
  return <div className="sticky bottom-0 z-10 mt-6 space-y-3 border-t border-line bg-canvas px-4 py-4 sm:rounded-xl sm:border sm:bg-surface">
    {(pending || feedback || sending) && <p className="text-sm text-muted" role="status">
      {sending ? "Saving acknowledgment…" : feedback || "Saved on this device · Waiting to sync"}
    </p>}
    {questionResult && <p role={questionResult.error ? "alert" : "status"} className="text-sm text-muted">{questionResult.message}</p>}
    {questionOpen && <form id="caregiver-question" className="grid gap-2" onSubmit={askQuestion}>
      <label className="grid gap-1 text-sm font-medium">Question for the office
        <textarea className={control} name="body" rows={3} maxLength={4000} required disabled={questionBusy} />
      </label>
      <Button className={`${solidButton} justify-self-start`} type="submit" disabled={questionBusy}>{questionBusy ? "Sending…" : "Send question"}</Button>
    </form>}
    <div className="grid grid-cols-2 gap-2">
      {pending ? <Button className={solidButton} disabled={sending} onClick={() => void sync(pending)}>Retry sync</Button>
        : <Button className={solidButton} disabled={!briefingId || !loaded || sending || confirmedCurrent}
          onClick={() => void acknowledge()}><CheckCircleIcon size={17} aria-hidden /> {confirmedCurrent ? "Acknowledged" : "I’ve read this"}</Button>}
      <Button className={outlineButton} aria-expanded={questionOpen} aria-controls={questionOpen ? "caregiver-question" : undefined}
        onClick={() => { setQuestionOpen(!questionOpen); setQuestionResult(undefined); }}>
        <ChatCircleIcon size={17} aria-hidden /> {questionOpen ? "Cancel question" : "Ask the office"}
      </Button>
    </div>
  </div>;
}
