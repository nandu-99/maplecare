import { z } from "zod";
import { buildSuggestions, fixtureProvider } from "@/briefing/assistant";
import { openAIProvider } from "@/briefing/openai";
import { authenticated } from "@/server/request";
import { getBriefingSources } from "@/server/workflow";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return authenticated(request, async (actor) => {
    const visitId = z.uuid().parse((await params).id);
    const notes = await getBriefingSources(actor, visitId);
    if (!notes.length) return Response.json({ error: "Add approved source notes before drafting." }, { status: 409 });
    if (notes.length > 20 || notes.reduce((size, { body }) => size + body.length, 0) > 24_000) {
      return Response.json({ error: "The approved notes exceed the briefing assistant’s input limit." }, { status: 422 });
    }
    const mode = process.env.BRIEFING_ASSISTANT_MODE ?? "fixture";
    const apiKey = process.env.OPENAI_API_KEY;
    if ((mode === "openai" && !apiKey) || (mode !== "openai" && mode !== "fixture")) {
      return Response.json({ error: "The briefing provider is unavailable. You can keep editing manually." }, { status: 503 });
    }
    try {
      const provider = mode === "openai" && apiKey
        ? openAIProvider(apiKey, process.env.OPENAI_BRIEFING_MODEL || undefined) : fixtureProvider;
      return Response.json({ mode: mode === "openai" ? "openai" : "fixture", suggestions: await buildSuggestions(notes, provider) });
    } catch {
      return Response.json({ error: "Couldn’t generate suggestions. You can keep editing manually." }, { status: 502 });
    }
  });
}
