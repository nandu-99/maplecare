import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { signedInUser } from "@/server/request";
import { getVisit, WorkflowError } from "@/server/workflow";

export default async function OfficeVisitPage({ params }: { params: Promise<{ id: string }> }) {
  const person = await signedInUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const record = await getVisit(person.id, id).catch((error: unknown) => {
    if (error instanceof WorkflowError && error.status === 404) notFound();
    throw error;
  });
  if (record.role === "caregiver") notFound();
  redirect(`/office/visits?agency=${record.visit.agencyId}&visit=${id}`);
}
