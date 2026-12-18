export const briefingFields = {
  arrival: "Arrival instructions",
  instructions: "Visit instructions",
  officeContact: "Office contact",
} as const;
export type BriefingField = keyof typeof briefingFields;
export const briefingKeys = Object.keys(briefingFields) as BriefingField[];

export type ApprovedNote = { title: string; body: string };
export type Evidence = { title: string; quote: string };
export type BriefingContent = Record<BriefingField, string> & {
  sources: string[];
  evidence?: Partial<Record<BriefingField, Evidence[]>>;
};

export function evidenceText(quotes: Evidence[]) {
  return quotes.map(({ quote }) => quote).join("\n");
}

export function sameBriefing(a: BriefingContent | undefined, b: BriefingContent) {
  return !!a && briefingKeys.every((field) => a[field] === b[field] &&
    JSON.stringify(a.evidence?.[field]?.map(({ title, quote }) => [title, quote]) ?? []) ===
      JSON.stringify(b.evidence?.[field]?.map(({ title, quote }) => [title, quote]) ?? [])) &&
    JSON.stringify(a.sources) === JSON.stringify(b.sources);
}

export function activeQuote(body: string, quote: string) {
  // Structured notes may explicitly label retired instructions. Preserve the active equivalent if it reappears.
  const activeLines = body.split(/\r?\n/).map((line) =>
    /^\s*(?:superseded|old)\b/i.test(line) ? "\0" : line);
  return activeLines.join("\n").includes(quote.replaceAll("\r\n", "\n"));
}

export function evidenceMatchesNotes(content: BriefingContent, notes: ApprovedNote[]) {
  const bodyByTitle = new Map(notes.map(({ title, body }) => [title, body]));
  return briefingKeys.every((key) => {
    const proof = content.evidence?.[key];
    return !proof || (evidenceText(proof) === content[key] && proof.every(({ title, quote }) => {
      const body = bodyByTitle.get(title);
      return body !== undefined && content.sources.includes(title) && activeQuote(body, quote);
    }));
  });
}
