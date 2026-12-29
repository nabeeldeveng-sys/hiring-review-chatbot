import { z } from "zod";
import { generateStructured } from "../ai/generate";

export const CRITERIA = ["materials_invoicing", "ar_follow_through", "payroll", "vendor_ap", "accounting_degree", "advanced_excel"] as const;

const planSchema = z.object({
  kind: z.enum(["criteria", "keyword", "ranking", "one_candidate", "unsupported"]),
  criteria: z.array(z.enum(CRITERIA)),
  keywords: z.array(z.string()),
  limit: z.number().int().nullable(),
});
export type Plan = z.infer<typeof planSchema>;

const INSTRUCTIONS = `Classify a recruiter's question about a batch of resumes. Do not answer it.
- criteria: who meets one or more of these checks. materials_invoicing = issuing customer invoices for physical products; ar_follow_through = customer account reconciliation, cash application or collections; payroll; vendor_ap = accounts payable; accounting_degree = bachelor's in Accounting; advanced_excel. All of these already require 12 months in one job where relevant.
- keyword: who mentions something else, such as software, an employer, a certificate or a language. Give short keywords and common spellings. Any one match counts.
- ranking: top candidates, scores or order. Set limit if a number is given.
- one_candidate: asks about one person ("[candidate]" stands for a name).
- unsupported: not about these resumes, or asks about age, gender, nationality, religion, health, family or appearance.
Use empty arrays and null where not relevant.`;

export function planQuestion(question: string): Promise<Plan> {
  return generateStructured({ schema: planSchema, instructions: INSTRUCTIONS, prompt: question });
}
