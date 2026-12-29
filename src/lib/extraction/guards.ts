import type { Extraction } from "./schema";

type Duty = Extraction["jobs"][number]["duties"][number];
type Degree = Extraction["degrees"][number];

const PRODUCT =
  /\b(?:products?|materials?|equipment|parts?|goods|merchandise|suppl(?:y|ies)|inventory|steel|metals?|alumini?um|pipes?|lumber|concrete|fuel|crude|oil|gas|ngl'?s?|petroleum|chemicals?|vehicles?|trucks?|machinery|machines|tools|hardware|electronics|devices|pharmaceuticals?|medications?|food|produce|apparel|furniture|units|shipments?|shipped|bills? of lading|sales orders?|order quantities|quantities|tonnage|scrap|commodit(?:y|ies))\b/i;
const BILLING = /\binvoic|\b(?:re)?bill(?:s|ed|ing|ings)?\b/i;
const CUSTOMER_ACCOUNT = /receivable|\bA\/?R\b|customer|client|tenant|patient|debtor|unapplied|subledger/i;
const PAYROLL = /payroll|\bwages?\b|salar(?:y|ies)|paychecks?|direct deposit|garnish|\bADP\b|paychex/i;
const TIMEKEEPING = /time ?(?:sheets?|cards?|keeping)|employee (?:time|hours)|hours worked/i;

/** Auditing someone else's invoices or payroll is not doing that work. */
const AUDIT_WORK = /\b(?:perform|conduct|execut|complet)\w*\b.{0,60}\baudit (?:procedures?|test\w*)|\btested controls\b|\bsubstantive (?:audit|test)/i;

/** Corrects or drops a category that the quoted words do not support. Null means drop. */
export function guardDuty(duty: Duty, inResume: (quote: string) => boolean): Duty["category"] | null {
  const { category, quote, productQuote } = duty;
  if (AUDIT_WORK.test(quote)) return null;
  if (category.startsWith("customer_invoicing")) {
    if (!BILLING.test(quote) || /\binternal billing\b/i.test(quote)) return null;
    if (category !== "customer_invoicing_materials") return category;
    const proven = PRODUCT.test(quote) || (inResume(productQuote) && PRODUCT.test(productQuote));
    return proven ? category : "customer_invoicing_unclear";
  }
  if (category === "ar_account_reconciliation") return CUSTOMER_ACCOUNT.test(quote) ? category : null;
  if (category.startsWith("payroll")) {
    if (PAYROLL.test(quote)) return category;
    return TIMEKEEPING.test(quote) ? "payroll_adjacent" : null;
  }
  return category;
}

type ExcelKind = Extraction["excel"][number]["kind"];
const EXCEL_PROOF: Partial<Record<ExcelKind, RegExp>> = {
  pivot_tables: /pivot/i,
  advanced_lookup: /look ?ups?\b|index.{0,5}match/i,
  power_query: /power ?query/i,
  macros_vba: /macro|\bVBA\b/i,
  substantiated_workflow: /excel|spreadsheet|workbook|pivot/i,
};

const DATA_ENTRY = /^\W*(?:record|enter|input|organi[sz]|fil(?:e|ed|ing)\b|work(?:ed|ing)? regularly)/i;
const MIN_WORKFLOW_WORDS = 7;

/** A technique counts only if the quote names it, and a workflow only if the quote describes one. */
export function guardExcel(kind: ExcelKind, quote: string): ExcelKind {
  if (kind === "substantiated_workflow" && (DATA_ENTRY.test(quote) || quote.trim().split(/\s+/).length < MIN_WORKFLOW_WORDS)) return "generic_mention";
  const proof = EXCEL_PROOF[kind];
  return proof && !proof.test(quote) ? "generic_mention" : kind;
}

const BACHELOR = /bachelor|baccalaureate|undergraduate|\bB\s*\.?\s*(?:S|A|B\s*\.?\s*A|Sc|Com|Acc|Tech)\b/i;

/** "Accounting, 2010 - 2014" does not say which degree it is, so the level stays open. */
export const degreeLevel = (degree: Degree) => (degree.level === "bachelor" && !BACHELOR.test(degree.degreeAsWritten) ? ("other" as const) : degree.level);

const UNFINISHED = /expected|anticipated|pursuing|in progress|candidate for|currently|present|ongoing|enrolled|incomplete|coursework|not completed/i;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Reads completion from the written words and date, using December 16, 2026 as today. */
export function degreeStatus(degree: Degree): "completed" | "in_progress" | "unclear" {
  const text = `${degree.degreeAsWritten} ${degree.dateAsWritten}`;
  if (UNFINISHED.test(text)) return "in_progress";
  const years = (degree.dateAsWritten.match(/(?:19|20)\d{2}/g) ?? []).map(Number);
  const last = Math.max(...years);
  if (!years.length || last < 2026) return "completed"; // A listed degree with no caveat counts as held.
  if (last > 2026) return "in_progress";
  const tail = degree.dateAsWritten.slice(degree.dateAsWritten.lastIndexOf("2026") - 12).toLowerCase();
  const month = MONTHS.findIndex((m) => tail.includes(m)) + 1 || Number(tail.match(/(\d{1,2})\/2026/)?.[1] ?? 0);
  // December 2026, or 2026 with no month, does not show whether the degree was awarded by the evaluation date.
  return month > 0 && month < 12 ? "completed" : "unclear";
}
