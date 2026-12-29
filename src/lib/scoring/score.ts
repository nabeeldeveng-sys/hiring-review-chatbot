import { calculateTenure } from "./tenure";
import type {
  CitedDuty, CriterionResult, DegreeFact, DutyFact, ExcelFact, GateResult, Rating, ResumeFacts, ScoreCard,
} from "./types";

export const MAX_POINTS = { materialsInvoicing: 65, arFollowThrough: 10, payroll: 25, vendorAp: 0 } as const;

const STRENGTH: Record<Rating, number> = { No: 0, Maybe: 1, Yes: 2 };

interface DutyRating { rating: Rating; missingFact: string | null }
type Rule = (duty: DutyFact) => DutyRating | null;

const yes: DutyRating = { rating: "Yes", missingFact: null };
const maybe = (missingFact: string): DutyRating => ({ rating: "Maybe", missingFact });

const materialsRule: Rule = (d) => {
  if (d.kind !== "customer_invoicing") return null;
  if (d.covers === "materials") return yes;
  if (d.covers === "unclear") return maybe("unclear whether invoices included materials or covered labor only");
  return { rating: "No", missingFact: null };
};

const arRule: Rule = (d) => {
  if (d.kind !== "ar_follow_through") return null;
  return d.activity === "unclear"
    ? maybe("unclear whether the work included customer-account reconciliation, cash application or collections")
    : yes;
};

const payrollRule: Rule = (d) => {
  if (d.kind !== "payroll") return null;
  return d.involvement === "direct" ? yes : maybe("unclear whether the candidate personally processed payroll");
};

const vendorApRule: Rule = (d) => {
  if (d.kind !== "vendor_ap") return null;
  return d.involvement === "direct" ? yes : maybe("unclear whether the candidate personally handled vendor invoices");
};

/** Uses the strongest eligible rating from any single job. Jobs never stack. */
function scoreCriterion(facts: ResumeFacts, rule: Rule, maxPoints: number): CriterionResult {
  let best: DutyRating = { rating: "No", missingFact: null };
  let evidence: CitedDuty[] = [];
  const excludedByTenure: CitedDuty[] = [];

  for (const job of facts.jobs) {
    const tenure = calculateTenure(job);
    for (const duty of job.duties) {
      let result = rule(duty);
      if (!result) continue;
      const cited: CitedDuty = {
        quote: duty.quote, section: duty.section, employer: job.employer,
        title: job.title, datesAsWritten: job.datesAsWritten, tenure,
      };
      if (tenure.status === "excluded") {
        excludedByTenure.push(cited);
        continue;
      }
      if (tenure.status === "uncertain" && result.rating !== "No") {
        const missing = [result.missingFact, `tenure: ${tenure.explanation}`].filter(Boolean).join("; ");
        result = maybe(missing);
      }
      if (STRENGTH[result.rating] > STRENGTH[best.rating]) {
        best = result;
        evidence = [cited];
      } else if (result.rating === best.rating) {
        evidence.push(cited);
      }
    }
  }
  const factor = best.rating === "Yes" ? 1 : best.rating === "Maybe" ? 0.5 : 0;
  return { ...best, points: maxPoints * factor, maxPoints, evidence, excludedByTenure };
}

/** True for an Accounting major or concentration. A minor does not count. */
function hasAccountingMajor(degree: DegreeFact): boolean {
  const withoutMinor = degree.degreeAsWritten.replace(/\bminor(?:ed)?\b[^,;|)]*/gi, "");
  return /\baccount(?:ing|ancy)\b/i.test(withoutMinor);
}

export function degreeGate(degrees: DegreeFact[]): GateResult {
  const accounting = degrees.filter(hasAccountingMajor);
  const met = accounting.filter((d) => d.level === "bachelor" && d.status === "completed");
  if (met.length) return { status: "Met", reason: "Bachelor's degree with an Accounting major or concentration", evidence: met };
  if (accounting.length) {
    return { status: "Unverified", reason: "Accounting study is listed, but a completed bachelor's degree in it is not clear", evidence: accounting };
  }
  const otherField = degrees.filter(
    (d) => (d.level === "bachelor" || d.level === "master_or_higher") && d.status === "completed",
  );
  if (otherField.length) {
    return { status: "Documented mismatch", reason: "Degree is in another field with no Accounting major or concentration", evidence: otherField };
  }
  return { status: "Unverified", reason: degrees.length ? "Degree information is unclear" : "No degree information found", evidence: degrees };
}

export function excelGate(excel: ExcelFact[]): GateResult {
  const of = (...kinds: ExcelFact["kind"][]) => excel.filter((e) => kinds.includes(e.kind));
  const standalone = of("power_query", "macros_vba", "substantiated_workflow");
  if (standalone.length) return { status: "Met", reason: "Concrete advanced Excel technique or workflow described", evidence: standalone };
  const pivots = of("pivot_tables");
  const lookups = of("advanced_lookup");
  if (pivots.length && lookups.length) {
    return { status: "Met", reason: "PivotTables together with advanced lookups", evidence: [...pivots, ...lookups] };
  }
  const partial = [...pivots, ...lookups];
  if (partial.length) {
    return { status: "Unverified", reason: "Only one of PivotTables or advanced lookups is documented", evidence: partial };
  }
  const denies = of("does_not_use_excel");
  if (denies.length) return { status: "Documented mismatch", reason: "Resume states the candidate does not use Excel", evidence: denies };
  const generic = of("generic_mention");
  return { status: "Unverified", reason: generic.length ? "Only a generic Excel mention" : "Excel is not mentioned", evidence: generic };
}

export function scoreResume(facts: ResumeFacts): ScoreCard {
  const materialsInvoicing = scoreCriterion(facts, materialsRule, MAX_POINTS.materialsInvoicing);
  const arFollowThrough = scoreCriterion(facts, arRule, MAX_POINTS.arFollowThrough);
  const payroll = scoreCriterion(facts, payrollRule, MAX_POINTS.payroll);
  const vendorAp = scoreCriterion(facts, vendorApRule, MAX_POINTS.vendorAp);
  const degree = degreeGate(facts.degrees);
  const excel = excelGate(facts.excel);
  const arScore = materialsInvoicing.points + arFollowThrough.points;
  return {
    materialsInvoicing, arFollowThrough, arScore, payroll, vendorAp,
    degreeGate: degree, excelGate: excel,
    bothGatesMet: degree.status === "Met" && excel.status === "Met",
    total: arScore + payroll.points,
  };
}
