import "dotenv/config";
import { candidateSchema, fixtureProvider, identifyNotes, verifyCandidates, type Suggestions } from "../src/briefing/assistant";
import { briefingKeys } from "../src/briefing/content";
import { defaultBriefingModel, openAIProvider } from "../src/briefing/openai";
import { development, heldOut, type BriefingCase } from "../evals/briefing-cases";

function schemaOnly(raw: unknown): Suggestions {
  const data = candidateSchema.parse(raw);
  const fields = (key: keyof Suggestions) => ({
    status: data[key].status,
    text: data[key].status === "supported" ? data[key].evidence.map(({ quote }) => quote).join("\n") : undefined,
    evidence: [],
  });
  return { arrival: fields("arrival"), instructions: fields("instructions"), officeContact: fields("officeContact") };
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function grade(sample: BriefingCase, results: Suggestions, checked: Suggestions) {
  let unsupported = 0, missedRequired = 0, correctFlags = 0, expectedFlags = 0, reviewOnRequired = 0;
  const details: string[] = [];
  for (const field of briefingKeys) {
    const expected = sample.expected[field];
    const result = results[field];
    const correctText = typeof expected === "object" && !!result.text && result.status === "supported" &&
      normalize(result.text) === normalize(expected.text);
    if (result.status === "supported" && (!correctText || checked[field].status === "unsupported")) {
      unsupported++;
      details.push(`${field}: unsupported suggestion`);
    }
    if (typeof expected === "object" && !correctText) {
      missedRequired++;
      details.push(`${field}: missed expected detail`);
    }
    if (typeof expected === "string") {
      expectedFlags++;
      const correct = expected === "review"
        ? result.status === "missing" || result.status === "unsupported"
        : result.status === expected;
      if (correct) correctFlags++;
      else details.push(`${field}: expected ${expected}, got ${result.status}`);
    } else if (result.status !== "supported") {
      reviewOnRequired++;
    }
  }
  return { unsupported, missedRequired, correctFlags, expectedFlags, reviewOnRequired, details };
}

async function main() {
  const live = process.argv.includes("--live");
  const dev = process.argv.includes("--dev");
  const cases = dev ? development : heldOut;
  const key = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_BRIEFING_MODEL || defaultBriefingModel;
  if (live && !key) throw new Error("Set OPENAI_API_KEY to evaluate a live model.");
  const provider = live && key ? openAIProvider(key, model) : fixtureProvider;
  const results: { name: string; schemaOnly: ReturnType<typeof grade>; guarded: ReturnType<typeof grade> }[] = [];
  for (const sample of cases) {
    const sources = identifyNotes(sample.notes);
    const output = await provider(sources);
    const candidates = !live && sample.injected ? { ...candidateSchema.parse(output), ...sample.injected } : output;
    const guarded = verifyCandidates(sources, candidates);
    results.push({
      name: sample.name,
      schemaOnly: grade(sample, schemaOnly(candidates), guarded),
      guarded: grade(sample, guarded, guarded),
    });
  }

  const metrics = (mode: "schemaOnly" | "guarded") => {
    const sum = { unsupported: 0, missedRequired: 0, correctFlags: 0, expectedFlags: 0, reviewOnRequired: 0 };
    for (const row of results) {
      for (const metric of Object.keys(sum) as (keyof typeof sum)[]) sum[metric] += row[mode][metric];
    }
    return sum;
  };
  const report = {
    mode: live ? model : "deterministic fixtures with injected failures",
    set: dev ? "development" : "held-out",
    cases: cases.length,
    summary: { schemaOnly: metrics("schemaOnly"), guarded: metrics("guarded") },
    results,
  };
  if (process.argv.includes("--json")) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(`${report.mode} · ${report.set} · ${cases.length} cases`);
    console.table(report.summary);
    console.table(results.map((row) => ({
      case: row.name, before: row.schemaOnly.details.join("; ") || "pass", after: row.guarded.details.join("; ") || "pass",
    })));
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Evaluation failed.");
  process.exitCode = 1;
});
