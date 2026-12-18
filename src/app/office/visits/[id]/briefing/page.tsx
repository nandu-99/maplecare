import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { signedInUser } from "@/server/request";
import { getVisit, listAgencies, WorkflowError } from "@/server/workflow";
import { BriefingEditor } from "@/ui/briefing-editor";
import { OfficeShell } from "@/ui/office-shell";

export default async function BriefingPage({ params }: { params: Promise<{ id: string }> }) {
  const person = await signedInUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await getVisit(person.id, id).catch((error: unknown) => {
    if (error instanceof WorkflowError && error.status === 404) notFound();
    throw error;
  });
  if (!("approvedNotes" in data)) notFound();

  const agency = (await listAgencies(person.id)).find((item) => item.id === data.visit.agencyId);
  return <OfficeShell agency={agency} userName={person.name} page="visits">
    <main id="workspace-main" tabIndex={-1} className="mx-auto min-h-0 w-full max-w-6xl min-w-0 overflow-y-auto overscroll-contain px-4 py-8 sm:px-7">
      <Link href={`/office/visits?agency=${data.visit.agencyId}&visit=${id}`} className="text-sm font-semibold text-primary hover:underline">Back to visit</Link>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">Briefing for {data.visit.clientName}</h1>
      <div className="mt-6"><BriefingEditor key={id} visitId={id} published={data.briefing}
        draft={data.draft?.content} approvedNotes={data.approvedNotes}
        assistantEnabled={data.briefingAssistantEnabled} /></div>
    </main>
  </OfficeShell>;
}
