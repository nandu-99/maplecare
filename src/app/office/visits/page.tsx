import Link from "next/link";
import { CalendarBlankIcon } from "@phosphor-icons/react/dist/ssr/CalendarBlank";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { z } from "zod";
import { signedInUser } from "@/server/request";
import { getVisit, listAgencies, listVisits, WorkflowError } from "@/server/workflow";
import { BriefingEditor } from "@/ui/briefing-editor";
import { CaregiverVisitContent } from "@/ui/caregiver-visit-content";
import { DashboardTour } from "@/ui/dashboard-tour";
import { OfficeVisitPanel } from "@/ui/office-visit-panel";
import { OfficeShell } from "@/ui/office-shell";
import { ReadinessMark } from "@/ui/readiness-mark";
import { RefreshVisibleQueue, VisitDrawer } from "@/ui/workspace-controls";
import { WorkspaceDate, WorkspaceSelect } from "@/ui/workspace-fields";
import { outlineButton, readinessLabels, visitDate, visitDay, visitTime } from "@/ui/visit-presentation";

const filters = z.object({
  agency: z.uuid().optional(),
  date: z.iso.date().optional(),
  status: z.enum(["all", "attention", "ready", "needs_coverage", "briefing_required", "question_open", "acknowledgment_pending"]).optional(),
  visit: z.uuid().optional(),
});

export default async function VisitsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const person = await signedInUser();
  const raw = await searchParams;
  const requested = {
    agency: filters.shape.agency.safeParse(raw.agency).data,
    date: filters.shape.date.safeParse(raw.date || undefined).data,
    status: filters.shape.status.safeParse(raw.status).data,
    visit: filters.shape.visit.safeParse(raw.visit).data,
  };
  const agencies = await listAgencies(person.id);
  const agency = agencies.find((item) => item.id === requested.agency) ?? agencies[0];
  const rows = agency ? await listVisits(person.id, agency.id) : [];
  const selected = agency && requested.visit
    ? await getVisit(person.id, requested.visit).catch((error: unknown) => {
      if (error instanceof WorkflowError && error.status === 404) return undefined;
      throw error;
    })
    : undefined;
  const active = selected?.visit.agencyId === agency?.id ? selected : undefined;
  const status = requested.status ?? "all";
  const briefingOpen = !!active && "people" in active && raw.panel === "briefing";
  const datedVisits = agency && requested.date
    ? rows.filter((row) => visitDay(agency.timeZone, row.scheduledAt) === requested.date)
    : rows;
  const visible = agency?.role === "caregiver" || status === "all" ? datedVisits
    : datedVisits.filter((row) => status === "attention" ? row.readiness !== "ready" : row.readiness === status);
  const query = new URLSearchParams();
  if (agency) query.set("agency", agency.id);
  if (requested.date) query.set("date", requested.date);
  if (status !== "all") query.set("status", status);
  const queueHref = `/office/visits?${query}`;
  const visitHref = active ? `${queueHref}&visit=${active.visit.id}` : queueHref;
  const summary = [
    { label: "All visits", key: "all", count: datedVisits.length, icon: CalendarBlankIcon, tone: "bg-[#f3eee8] text-[#695344]" },
    { label: "Needs attention", key: "attention", count: datedVisits.filter((row) => row.readiness && row.readiness !== "ready").length, icon: WarningCircleIcon, tone: "bg-attention text-attention-foreground" },
    { label: "Ready", key: "ready", count: datedVisits.filter((row) => row.readiness === "ready").length, icon: CheckCircleIcon, tone: "bg-ready text-ready-foreground" },
  ];

  return <>
    <RefreshVisibleQueue />
    <OfficeShell agency={agency} userName={person.name} page="visits">
      <main id="workspace-main" tabIndex={-1} className="mx-auto flex min-h-0 w-full max-w-[1480px] min-w-0 flex-col overflow-y-auto overscroll-contain px-4 py-4 sm:px-7 sm:py-6 lg:px-8">
        <header className="mb-4 flex shrink-0 flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{agency?.role === "caregiver" ? "Your first visits" : "First visits"}</h1>
            {agency && <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">{agency.role === "caregiver"
              ? "Open a visit to read its briefing and check the arrival instructions."
              : "See who’s assigned and which visits need attention. Open a visit to review its handoff."}</p>}
          </div>
          {agency && <DashboardTour role={agency.role} />}
        </header>
        {agency && agency.role !== "caregiver" && <nav id="visit-readiness-summary" aria-label="Filter by visit status" className="mb-4 grid shrink-0 grid-cols-3 gap-2 sm:gap-3">
          {summary.map(({ label, key, count, icon: Icon, tone }) => {
            const target = new URLSearchParams(query);
            if (key === "all") target.delete("status");
            else target.set("status", key);
            const href = `/office/visits?${target}`;
            return <Link key={key} href={href}
              aria-current={key === status ? "true" : undefined} aria-label={`${label}, ${count}`}
              className={`flex min-w-0 flex-col gap-1.5 rounded-xl border px-2.5 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-row sm:items-center sm:gap-3 sm:px-4 ${key === status ? "border-[#dcb79a] bg-[#fffaf4]" : "border-line bg-surface hover:border-[#dcb79a]"}`}>
              <span className={`hidden size-9 shrink-0 place-items-center rounded-lg sm:grid ${tone}`}><Icon size={19} aria-hidden /></span>
              <span className="min-w-0"><span className="block text-xs font-medium text-muted">{label}</span>
                <span className="block font-display text-xl font-semibold leading-none tabular-nums sm:mt-1 sm:text-2xl">{count}</span></span>
            </Link>;
          })}
        </nav>}
        {!agency ? <p className="rounded-xl border border-line bg-surface p-6 text-muted">Your account is awaiting an agency membership.</p> :
          <section aria-label="Visit queue" className="flex min-h-36 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface">
              <form id="visit-filters" key={queueHref} action="/office/visits" className="flex shrink-0 flex-wrap items-end gap-2 border-b border-line p-3 sm:gap-3 sm:p-4">
                {agencies.length > 1
                  ? <WorkspaceSelect label="Agency" name="agency" value={agency.id} className="min-w-32 flex-1"
                      items={agencies.map((item) => ({ value: item.id, label: item.name }))} />
                  : <input type="hidden" name="agency" value={agency.id} />}
                <WorkspaceDate label="Visit date" name="date" value={requested.date} className="min-w-32 flex-1 sm:flex-none" />
                {agency.role !== "caregiver" && <WorkspaceSelect label="Readiness" name="status" value={status} className="min-w-36 flex-1 sm:flex-none"
                  items={[{ value: "all", label: "All statuses" }, { value: "attention", label: "Needs attention" },
                    ...Object.entries(readinessLabels).map(([value, label]) => ({ value, label }))]} />}
                <button className={outlineButton} type="submit">Apply filters</button>
                {(requested.date || status !== "all") && <Link className={`${outlineButton} border-transparent text-muted`} href={`/office/visits?agency=${agency.id}`}>Clear</Link>}
              </form>
              <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
              {visible.length === 0 ? <div id="visit-empty-state" className="grid justify-items-center gap-2 px-6 py-15 text-center">
                <CalendarBlankIcon size={30} className="text-muted" aria-hidden />
                <h2 className="font-semibold">No visits to show</h2>
                <p className="text-sm text-muted">{rows.length ? "Try a different date or readiness filter." : "First visits for this agency will appear here."}</p>
              </div> : <table className="w-full text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-line bg-canvas text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Visit</th>
                    {agency.role !== "caregiver" && <th scope="col" className="hidden px-3 py-3 font-medium sm:table-cell">Caregiver</th>}
                    {agency.role !== "caregiver" && <th scope="col" className="px-3 py-3 font-medium">Readiness</th>}
                    <th scope="col" className="hidden px-3 py-3 font-medium md:table-cell">Attendance</th>
                    <th scope="col" className="w-8"><span className="sr-only">Details</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map((row) => {
                    const href = `${queueHref}&visit=${row.id}`;
                    return <tr data-tour-visit className={`relative ${active?.visit.id === row.id ? "bg-attention/70" : "hover:bg-canvas"}`} key={row.id}>
                      <td className="px-4 py-3.5">
                        <Link id={`open-visit-${row.id}`} scroll={false} aria-haspopup="dialog" aria-current={active?.visit.id === row.id ? "true" : undefined}
                          className="rounded font-semibold underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:outline-2 focus-visible:outline-primary" href={href}>{row.clientName}</Link>
                        <div className="mt-1 text-xs text-muted tabular-nums">{visitDate(agency.timeZone, row.scheduledAt)} · {visitTime(agency.timeZone, row.scheduledAt)}</div>
                        {agency.role !== "caregiver" && <div className="mt-1 text-xs text-muted sm:hidden">{row.caregiverName ?? "Unassigned"}</div>}
                      </td>
                      {agency.role !== "caregiver" && <td className="hidden px-3 py-3 text-muted sm:table-cell">{row.caregiverName ?? "Unassigned"}</td>}
                      {agency.role !== "caregiver" && <td className="px-3 py-3">
                        {row.readiness && <ReadinessMark status={row.readiness} />}
                        {row.cutoffMissed && <div className="mt-1 text-xs font-medium text-attention-foreground">Cutoff missed</div>}
                        <div className="mt-1 text-xs text-muted md:hidden">{row.startedAt ? "Started" : "Not started"}</div>
                      </td>}
                      <td className="hidden px-3 py-3 whitespace-nowrap text-muted md:table-cell">{row.startedAt ? `Started ${visitTime(agency.timeZone, row.startedAt)}` : "Not started"}</td>
                      <td className="pr-2 text-muted"><CaretRightIcon size={17} aria-hidden /></td>
                    </tr>;
                  })}
                </tbody>
              </table>}
              </div>
          </section>}
        {active && <VisitDrawer title={briefingOpen ? `Briefing for ${active.visit.clientName}` : active.visit.clientName}
          closeHref={queueHref} openerId={`open-visit-${active.visit.id}`} focusKey={briefingOpen ? "briefing" : "visit"}>
          {"changedFields" in active ? <CaregiverVisitContent state={active} accountId={person.id} /> : briefingOpen ? <div className="space-y-4 p-5">
            <Link href={visitHref} scroll={false} className="text-sm font-semibold text-primary hover:underline">Back to visit</Link>
            <BriefingEditor key={active.visit.id} visitId={active.visit.id} published={active.briefing} draft={active.draft?.content}
              approvedNotes={active.approvedNotes} assistantEnabled={active.briefingAssistantEnabled} compact />
          </div> : <OfficeVisitPanel visit={active} briefingHref={`${visitHref}&panel=briefing`} />}
        </VisitDrawer>}
      </main>
    </OfficeShell>
  </>;
}
