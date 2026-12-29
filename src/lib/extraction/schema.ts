import { z } from "zod";

export const DUTY_CATEGORIES = [
  "customer_invoicing_materials",
  "customer_invoicing_labor_or_service_only",
  "customer_invoicing_unclear",
  "ar_account_reconciliation",
  "ar_cash_application",
  "ar_collections",
  "ar_unclear",
  "payroll_direct",
  "payroll_adjacent",
  "vendor_ap_direct",
  "vendor_ap_unclear",
] as const;

/** What the AI returns: quotes and categories only. It has no field for a score. */
export const extractionSchema = z.object({
  jobs: z.array(z.object({
    employer: z.string(),
    title: z.string(),
    datesAsWritten: z.string(),
    section: z.string(),
    summaryQuotes: z.array(z.string()),
    duties: z.array(z.object({
      category: z.enum(DUTY_CATEGORIES),
      quote: z.string(),
      /** Words from the same job naming the physical product invoiced, or empty. */
      productQuote: z.string(),
    })),
  })),
  degrees: z.array(z.object({
    degreeAsWritten: z.string(),
    level: z.enum(["associate", "bachelor", "master_or_higher", "other"]),
    /** Dates and words such as "Expected" or "In progress", exactly as written. */
    dateAsWritten: z.string(),
    section: z.string(),
  })),
  excel: z.array(z.object({
    kind: z.enum(["pivot_tables", "advanced_lookup", "power_query", "macros_vba", "substantiated_workflow", "generic_mention", "does_not_use_excel"]),
    quote: z.string(),
    section: z.string(),
  })),
});

export type Extraction = z.infer<typeof extractionSchema>;
