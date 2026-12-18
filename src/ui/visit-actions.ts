export class VisitActionError extends Error {
  constructor(message: string, public readonly status: number, public readonly reason?: string) {
    super(message);
  }
}

export async function sendVisitAction(visitId: string, action: object) {
  const response = await fetch(`/api/visits/${visitId}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new VisitActionError(data?.error ?? "Couldn’t update this visit.", response.status, data?.reason);
  return data;
}
