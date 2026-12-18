import { z } from "zod";
import type { BriefingContent } from "./content";

const line = z.string().trim().min(1).max(4000);
const evidence = z.array(z.object({
  title: z.string().trim().min(1).max(120), quote: z.string().trim().min(1).max(400),
})).min(1).max(3).optional();

export const briefingContentInput = z.object({
  arrival: line, instructions: line, officeContact: line, sources: z.array(line).max(20),
  evidence: z.object({ arrival: evidence, instructions: evidence, officeContact: evidence }).optional(),
}) satisfies z.ZodType<BriefingContent>;
