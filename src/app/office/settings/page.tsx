import { notFound } from "next/navigation";
import { z } from "zod";
import { agencySettings } from "@/server/agency-office";
import { signedInUser } from "@/server/request";
import { listAgencies } from "@/server/workflow";
import { MemberRoleForm, PolicyForm } from "@/ui/agency-setting-forms";
import { OfficeShell } from "@/ui/office-shell";
import { WorkspaceSelect } from "@/ui/workspace-fields";
import { outlineButton } from "@/ui/visit-presentation";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ agency?: string }> }) {
  const person = await signedInUser();
  const requested = z.uuid().safeParse((await searchParams).agency).data;
  const adminAgencies = (await listAgencies(person.id)).filter((agency) => agency.role === "admin");
  const selected = requested ? adminAgencies.find((agency) => agency.id === requested) : adminAgencies[0];
  if (!selected) notFound();
  const { agency, members } = await agencySettings(person.id, selected.id);
  return <OfficeShell agency={{ id: agency.id, name: agency.name, role: "admin" }} userName={person.name} page="settings">
    <main id="workspace-main" tabIndex={-1} className="mx-auto min-h-0 w-full max-w-6xl min-w-0 space-y-6 overflow-y-auto overscroll-contain px-4 py-7 sm:px-7 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Agency settings</h1>
        {adminAgencies.length > 1 && <form className="flex items-end gap-2">
          <WorkspaceSelect label="Agency" name="agency" value={agency.id} className="min-w-36"
            items={adminAgencies.map((item) => ({ value: item.id, label: item.name }))} />
          <button className={outlineButton}>Open</button>
        </form>}
      </div>
      <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold">Handoff policy</h2>
        <PolicyForm key={agency.id} agency={agency} />
      </section>
      <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Team access</h2>
        <ul className="mt-3 divide-y divide-line">
          {members.map((member) => <li key={member.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
            <div className="min-w-0"><p className="font-medium">{member.name}</p>
              <p className="break-all text-sm text-muted">{member.email}</p></div>
            <MemberRoleForm agencyId={agency.id} person={member} />
          </li>)}
        </ul>
      </section>
    </main>
  </OfficeShell>;
}
