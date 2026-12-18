import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { handoffReport } from "@/server/agency-office";
import { signedInUser } from "@/server/request";
import { listAgencies } from "@/server/workflow";
import { OfficeShell } from "@/ui/office-shell";
import { WorkspaceDate, WorkspaceSelect } from "@/ui/workspace-fields";
import { outlineButton, visitDate, visitDay, visitTime } from "@/ui/visit-presentation";

const day = z.iso.date();
const dayMs = 86_400_000;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ agency?: string; from?: string; through?: string }> }) {
  const person = await signedInUser();
  const filters = await searchParams;
  const id = z.uuid().safeParse(filters.agency).data;
  const permitted = (await listAgencies(person.id)).filter((agency) => agency.role !== "caregiver");
  const agency = id ? permitted.find((item) => item.id === id) : permitted[0];
  if (!agency) notFound();
  const now = new Date();
  const today = Date.parse(`${visitDay(agency.timeZone, now)}T00:00:00Z`);
  const from = day.safeParse(filters.from).data ?? new Date(today - 6 * dayMs).toISOString().slice(0, 10);
  const through = day.safeParse(filters.through).data ?? new Date(today + 1 * dayMs).toISOString().slice(0, 10);
  const report = from <= through ? await handoffReport(person.id, agency.id, from, through, now) : undefined;
  return <OfficeShell agency={{ id: agency.id, name: agency.name, role: agency.role }} userName={person.name} page="reports">
    <main id="workspace-main" tabIndex={-1} className="mx-auto min-h-0 w-full max-w-6xl min-w-0 space-y-6 overflow-y-auto overscroll-contain px-4 py-7 sm:px-7 sm:py-10">
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Handoff reports</h1>
      <form key={`${agency.id}:${from}:${through}`} className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface p-4">
        <WorkspaceSelect label="Agency" name="agency" value={agency.id} className="min-w-36"
          items={permitted.map((item) => ({ value: item.id, label: item.name }))} />
        <WorkspaceDate label="From" name="from" value={from} className="min-w-33" />
        <WorkspaceDate label="Through" name="through" value={through} className="min-w-33" />
        <button className={outlineButton}>Apply dates</button>
      </form>
      {!report ? <p role="alert" className="rounded-xl bg-attention p-4 text-attention-foreground">Choose an end date on or after the start date.</p> : <>
        <dl className="grid gap-3 rounded-xl border border-line bg-surface px-5 py-4 sm:grid-cols-3 sm:divide-x sm:divide-line">
          <div><dt className="text-sm text-muted">First visits</dt><dd className="mt-1 text-3xl font-semibold tabular-nums">{report.total}</dd></div>
          <div className="sm:pl-5"><dt className="text-sm text-muted">Acknowledged by cutoff</dt>
            <dd className="mt-1 text-3xl font-semibold tabular-nums">{report.onTime}<span className="text-lg text-muted"> / {report.eligible}</span></dd>
            <dd className="text-xs text-muted">Among visits whose cutoff has passed</dd></div>
          <div className="sm:pl-5"><dt className="text-sm text-muted">Needed office follow-up</dt><dd className="mt-1 text-3xl font-semibold tabular-nums">{report.followUp}</dd>
            <dd className="text-xs text-muted">Visits with an escalation or manual follow-up</dd></div>
        </dl>
        <section className="overflow-hidden rounded-xl border border-line bg-surface" aria-label="Visit breakdown">
          {!report.details.length ? <p className="p-6 text-muted">No first visits in this date range.</p> :
            <ul className="divide-y divide-line">
              {report.details.map((row) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><Link className="font-semibold text-primary hover:underline" href={`/office/visits?agency=${agency.id}&visit=${row.id}`}>{row.clientName}</Link>
                  <p className="mt-1 text-xs text-muted">{visitDate(agency.timeZone, row.scheduledAt)} · {visitTime(agency.timeZone, row.scheduledAt)}</p></div>
                <div className="text-right text-sm"><p>{row.onTime === null ? "Cutoff upcoming" : row.onTime ? "Acknowledged on time" : "Cutoff missed"}</p>
                  {row.neededFollowUp && <p className="text-xs text-attention-foreground">Needed follow-up</p>}</div>
              </li>)}
            </ul>}
        </section>
      </>}
    </main>
  </OfficeShell>;
}
