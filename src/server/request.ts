import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { auth } from "./auth";
import { WorkflowError } from "./workflow";

export async function signedInUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  return session.user;
}

export async function authenticated(request: Request, run: (actorId: string) => Promise<Response>) {
  try {
    if (request.method !== "GET") {
      const configuredUrl = process.env.BETTER_AUTH_URL;
      if (!configuredUrl || request.headers.get("origin") !== new URL(configuredUrl).origin) {
        return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
      }
    }
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return Response.json({ error: "Sign in to continue." }, { status: 401 });
    return await run(session.user.id);
  } catch (error) {
    if (error instanceof WorkflowError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof ZodError || error instanceof SyntaxError) {
      return Response.json({ error: "Invalid request." }, { status: 400 });
    }
    throw error;
  }
}
