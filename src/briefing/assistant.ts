import { z } from "zod";
import { activeQuote, briefingKeys, evidenceText, type ApprovedNote, type BriefingField, type Evidence } from "./content";

const candidate = z.object({
  status: z.enum(["supported", "missing", "conflict"]),
  evidence: z.array(z.object({ sourceId: z.string(), quote: z.string() })),
});

export const candidateSchema = z.object({
  arrival: candidate, instructions: candidate, officeContact: candidate,
});

export type Candidates = z.infer<typeof candidateSchema>;
export type DraftSource = ApprovedNote & { sourceId: string };
export type CandidateProvider = (sources: DraftSource[]) => Promise<unknown>;
export type Suggestion = {
  status: Candidates[BriefingField]["status"] | "unsupported";
  text?: string;
  evidence: Evidence[];
};
export type Suggestions = Record<BriefingField, Suggestion>;

export function identifyNotes(notes: ApprovedNote[]): DraftSource[] {
  return notes.map((note, index) => ({ ...note, sourceId: `note-${index + 1}` }));
}

export function verifyCandidates(sources: DraftSource[], response: unknown): Suggestions {
  const candidates = candidateSchema.parse(response);
  const byId = new Map(sources.map((source) => [source.sourceId, source]));

  function check(field: BriefingField): Suggestion {
    const { status, evidence } = candidates[field];
    if (status === "missing") return { status, evidence: [] };
    const valid: Evidence[] = [];
    for (const { sourceId, quote } of evidence) {
      const source = byId.get(sourceId);
      const excerpt = quote.trim();
      if (!source || !excerpt || excerpt.length > 400 || !activeQuote(source.body, excerpt)) {
        return { status: "unsupported", evidence: [] };
      }
      if (!valid.some((item) => item.quote === excerpt)) valid.push({ title: source.title, quote: excerpt });
    }
    if (valid.length < (status === "conflict" ? 2 : 1) || valid.length > 3) {
      return { status: "unsupported", evidence: [] };
    }
    return status === "conflict" ? { status, evidence: valid } : { status, text: evidenceText(valid), evidence: valid };
  }
  return { arrival: check("arrival"), instructions: check("instructions"), officeContact: check("officeContact") };
}

export async function buildSuggestions(notes: ApprovedNote[], provider: CandidateProvider) {
  const sources = identifyNotes(notes);
  return verifyCandidates(sources, await provider(sources));
}

const fieldByPrefix: Record<string, BriefingField> = {
  arrival: "arrival", visit: "instructions", "office contact": "officeContact",
};

// A predictable adapter for labeled fictional fixture notes. It exercises the review flow locally.
export const fixtureProvider: CandidateProvider = async (sources) => {
  const result: Candidates = {
    arrival: { status: "missing", evidence: [] },
    instructions: { status: "missing", evidence: [] },
    officeContact: { status: "missing", evidence: [] },
  };
  for (const source of sources) {
    for (const line of source.body.split(/\r?\n/)) {
      const match = /^\s*(arrival|visit|office contact):\s*(.+)$/i.exec(line);
      if (!match) continue;
      const field = fieldByPrefix[match[1].toLowerCase()];
      const quote = match[2].trim();
      if (quote && !result[field].evidence.some((item) => item.quote === quote)) {
        result[field].evidence.push({ sourceId: source.sourceId, quote });
      }
    }
  }
  for (const field of briefingKeys) {
    const { evidence } = result[field];
    if (evidence.length > 0) result[field].status = evidence.length === 1 ? "supported" : "conflict";
    result[field].evidence = evidence.slice(0, 3);
  }
  return result;
};
