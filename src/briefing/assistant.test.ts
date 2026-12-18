import { expect, it } from "vitest";
import { buildSuggestions, fixtureProvider, identifyNotes, verifyCandidates } from "./assistant";
import { evidenceMatchesNotes, sameBriefing } from "./content";

it("extracts supported excerpts and presents conflicts for manual review", async () => {
  const result = await buildSuggestions([
    { title: "Office", body: "Office contact: Call the office.\nArrival: Use the front door." },
    { title: "Family", body: "Arrival: Use the garden gate." },
  ], fixtureProvider);
  expect(result.officeContact).toEqual({
    status: "supported", text: "Call the office.", evidence: [{ title: "Office", quote: "Call the office." }],
  });
  expect(result.arrival).toMatchObject({ status: "conflict", evidence: [{ title: "Office" }, { title: "Family" }] });
  expect(result.arrival.text).toBeUndefined();
  expect(result.instructions.status).toBe("missing");
});

it("withholds invented excerpts, retired instructions, and quotes from nonexistent sources", () => {
  const sources = identifyNotes([{ title: "Update", body: "Superseded arrival: Use the garage.\nArrival: Use the lobby." }]);
  const result = verifyCandidates(sources, {
    arrival: { status: "supported", evidence: [{ sourceId: "note-1", quote: "Use the garage." }] },
    instructions: { status: "supported", evidence: [{ sourceId: "note-1", quote: "Bring the access key." }] },
    officeContact: { status: "supported", evidence: [{ sourceId: "note-12", quote: "Use the lobby." }] },
  });
  expect(Object.values(result)).toEqual(Array.from({ length: 3 }, () => ({ status: "unsupported", evidence: [] })));
});

it("checks that persisted human-approved text matches cited evidence and accepts legacy manual content", () => {
  const manual = { arrival: "Use the lobby.", instructions: "Introduce yourself.", officeContact: "Call the office.", sources: ["Access"] };
  const proof = { ...manual, evidence: { arrival: [{ title: "Access", quote: "Use the lobby." }] } };
  expect(evidenceMatchesNotes(manual, [])).toBe(true);
  expect(evidenceMatchesNotes(proof, [{ title: "Access", body: "Arrival: Use the lobby." }])).toBe(true);
  expect(evidenceMatchesNotes(proof, [{ title: "Access", body: "Arrival: Use the side door." }])).toBe(false);
  expect(sameBriefing(proof, { ...proof, evidence: { arrival: [{ quote: "Use the lobby.", title: "Access" }] } })).toBe(true);
});
