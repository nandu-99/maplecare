import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { signedInUser } from "@/server/request";
import { inspectSimulation } from "@/server/simulator";
import { WorkflowError } from "@/server/workflow";
import { ReadinessMark } from "@/ui/readiness-mark";
import { SimulationControls } from "@/ui/simulation-controls";
import { visitTime } from "@/ui/visit-presentation";

export default async function SimulationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const actor = await signedInUser();
  const data = await inspectSimulation(actor.id, id).catch((error: unknown) => {
    if (error instanceof WorkflowError) notFound();
    throw error;
  });

  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-7">
    <Link href={`/office/visits?agency=${data.visit.agencyId}&visit=${id}`} className="text-sm font-semibold text-primary hover:underline">Back to visit</Link>
    <div><h1 className="text-3xl font-semibold tracking-tight">Handoff simulator</h1>
      <p className="mt-2 text-sm text-muted">{data.visit.clientName} · Fictional records and simulated notifications</p></div>
    <SimulationControls visitId={id} people={data.people} assignmentId={data.assignmentId} briefingId={data.briefingId} />
    <div className="grid gap-4 sm:grid-cols-2">
      {[["Live handoff", data.live], ["Rebuilt from the timeline", data.replay]].map(([label, result]) =>
        typeof result !== "string" && <section key={String(label)} className="rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-3 font-semibold">{String(label)}</h2>
          <ReadinessMark status={result.readiness} />
          <p className="mt-2 text-sm text-muted">{result.startedAt
            ? `Started at ${visitTime(data.timeZone, new Date(result.startedAt))}` : "Visit not started"}</p>
          <p className="mt-1 text-sm text-muted">Open office issues · {result.issueIds.length}</p>
        </section>)}
    </div>
    <p className={`rounded-lg px-4 py-3 text-sm ${data.matches ? "bg-ready text-ready-foreground" : "bg-attention text-attention-foreground"}`}>
      {data.matches ? "Replayed status matches the live handoff." : "Replayed and live status differ."} Replay makes no deliveries.
    </p>
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="font-semibold">Provider records</h2>
      {data.sources.length === 0 ? <p className="mt-2 text-sm text-muted">No source records have been staged.</p> :
        <ul className="mt-2 space-y-1 text-sm">{data.sources.map((source) => <li key={source.stream}>
          <span className="capitalize">{source.stream}</span> · revision {source.revision}
        </li>)}</ul>}
      <h3 className="mt-5 font-semibold">Received events</h3>
      {data.receipts.length === 0 ? <p className="mt-2 text-sm text-muted">No provider events have arrived.</p> :
        <ul className="mt-2 space-y-1 text-sm">{data.receipts.map((event) => <li key={`${event.stream}/${event.eventId}`}>
          {event.eventId} · {event.outcome?.replaceAll("_", " ")}
        </li>)}</ul>}
    </section>
  </main>;
}
