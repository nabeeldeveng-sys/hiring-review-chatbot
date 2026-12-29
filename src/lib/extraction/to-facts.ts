import type { DutyFact, ResumeFacts } from "../scoring/types";
import { parseRange } from "./dates";
import { degreeLevel, degreeStatus, guardDuty, guardExcel } from "./guards";
import type { Extraction } from "./schema";
import { createNearbyWordsChecker, createQuoteChecker } from "./verify";

type Category = Extraction["jobs"][number]["duties"][number]["category"];
type DutyDetail = DutyFact extends infer D ? (D extends DutyFact ? Omit<D, "quote" | "section"> : never) : never;

const DETAILS: Record<Category, DutyDetail> = {
  customer_invoicing_materials: { kind: "customer_invoicing", covers: "materials" },
  customer_invoicing_labor_or_service_only: { kind: "customer_invoicing", covers: "labor_or_service_only" },
  customer_invoicing_unclear: { kind: "customer_invoicing", covers: "unclear" },
  ar_account_reconciliation: { kind: "ar_follow_through", activity: "account_reconciliation" },
  ar_cash_application: { kind: "ar_follow_through", activity: "cash_application" },
  ar_collections: { kind: "ar_follow_through", activity: "collections" },
  ar_unclear: { kind: "ar_follow_through", activity: "unclear" },
  payroll_direct: { kind: "payroll", involvement: "direct" },
  payroll_adjacent: { kind: "payroll", involvement: "adjacent" },
  vendor_ap_direct: { kind: "vendor_ap", involvement: "direct" },
  vendor_ap_unclear: { kind: "vendor_ap", involvement: "unclear" },
};

/** "A C C O U N T I N G" -> "ACCOUNTING" */
const closeLetterSpacing = (s: string) => s.replace(/(?<!\p{L})(?:\p{L} ){3,}\p{L}(?!\p{L})/gu, (run) => run.replace(/ /g, ""));

/** Turns AI output into facts, dropping anything the resume text does not contain. */
export function toFacts(extraction: Extraction, resumeText: string): { facts: ResumeFacts; warnings: string[] } {
  const inResume = createQuoteChecker(resumeText);
  const nearby = createNearbyWordsChecker(resumeText);
  const wordsNearby = (phrase: string) => inResume(phrase) || nearby(phrase);
  const warnings: string[] = [];
  const keep = (quote: string, what: string, check = inResume) => {
    if (check(quote)) return true;
    warnings.push(`Dropped ${what}: quote not found in the resume ("${quote.slice(0, 80)}")`);
    return false;
  };

  // A missing or unusual employer name is noted, but the job itself still counts.
  const keepEmployer = (employer: string) => {
    if (!inResume(employer) && !resumeText.includes(employer)) warnings.push(`Employer needs review: "${employer || "not stated"}"`);
    return true;
  };

  const jobs = extraction.jobs
    .filter((job) => keep(job.title, "job title", wordsNearby) && keepEmployer(job.employer))
    .map((job) => {
      const { start, end } = wordsNearby(job.datesAsWritten) ? parseRange(job.datesAsWritten) : { start: null, end: null };
      if (!start || !end) warnings.push(`Dates need review for ${job.title}, ${job.employer}: "${job.datesAsWritten}"`);
      return {
        employer: job.employer, title: job.title, datesAsWritten: job.datesAsWritten, start, end,
        duties: job.duties
          .filter((d) => keep(d.quote, d.category))
          .flatMap((d) => {
            const category = guardDuty(d, inResume);
            return category ? [{ quote: d.quote, section: job.section, ...DETAILS[category] } as DutyFact] : [];
          }),
      };
    });

  return {
    facts: {
      jobs,
      degrees: extraction.degrees
        .filter((d) => keep(d.degreeAsWritten, "degree", wordsNearby))
        .map((d) => ({ degreeAsWritten: closeLetterSpacing(d.degreeAsWritten), level: degreeLevel(d), status: degreeStatus(d), section: d.section, quote: [d.degreeAsWritten, d.dateAsWritten].filter(Boolean).join(", ") })),
      excel: extraction.excel
        .filter((e) => keep(e.quote, "Excel evidence"))
        .map((e) => ({ ...e, kind: guardExcel(e.kind, e.quote) })),
    },
    warnings,
  };
}
