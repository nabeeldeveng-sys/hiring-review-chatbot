import type { Batch, ReviewedCandidate } from "../review/batch";
import type { CriterionResult, GateResult } from "../scoring/types";
import { CRITERIA, type Plan } from "./plan";
import type { Answer, Claim, Label } from "./types";

type Criterion = (typeof CRITERIA)[number];
type Finding = Pick<Claim, "claim" | "label" | "section" | "quote">;

const NAMES: Record<Criterion, string> = {
  materials_invoicing: "Customer invoicing for physical products", ar_follow_through: "AR follow-through", payroll: "Payroll",
  vendor_ap: "Vendor AP", accounting_degree: "Accounting degree", advanced_excel: "Advanced Excel",
};

function fromCriterion(name: string, r: CriterionResult): Finding {
  const e = r.evidence[0];
  if (r.rating === "No" || !e) return { claim: `${name}: not found`, label: "Not found in reviewed documents", section: null, quote: null };
  const where = `${e.title}, ${e.employer} (${e.datesAsWritten}; calculated tenure: ${e.tenure.explanation})`;
  return {
    claim: r.missingFact ? `${name}: ${where}. Missing: ${r.missingFact}` : `${name}: ${where}`,
    label: r.rating === "Yes" ? "Documented" : "Uncertain", section: e.section, quote: e.quote,
  };
}

function fromGate(name: string, g: GateResult): Finding {
  const e = g.evidence[0];
  const label: Label = g.status === "Met" ? "Documented" : e && g.status === "Unverified" ? "Uncertain" : "Not found in reviewed documents";
  return { claim: `${name}: ${g.reason}`, label, section: e?.section ?? null, quote: e?.quote ?? null };
}

function check(c: ReviewedCandidate, criterion: Criterion): Finding {
  const s = c.score;
  switch (criterion) {
    case "materials_invoicing": return fromCriterion(NAMES[criterion], s.materialsInvoicing);
    case "ar_follow_through": return fromCriterion(NAMES[criterion], s.arFollowThrough);
    case "payroll": return fromCriterion(NAMES[criterion], s.payroll);
    case "vendor_ap": return fromCriterion(NAMES[criterion], s.vendorAp);
    case "accounting_degree": return fromGate(NAMES[criterion], s.degreeGate);
    case "advanced_excel": return fromGate(NAMES[criterion], s.excelGate);
  }
}

const MISSING: Label = "Not found in reviewed documents";
const cite = (c: ReviewedCandidate, f: Finding): Claim => ({ candidate: c.name, fileName: c.fileName, ...f });
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Nearest preceding line that looks like a section heading. */
function sectionAt(lines: string[], index: number): string | null {
  for (let i = index; i >= 0; i--) {
    const line = lines[i].trim();
    if (line.length <= 45 && /^(?:[A-Z\s]*)(?:experience|education|skills|summary|objective|certifications?|employment|qualifications|profile|languages|projects|training)\b/i.test(line)) return line;
  }
  return null;
}

const SCORE_WORDS = /\b(?:scor(?:e|es|ed|ing)|rank(?:s|ed|ing)?|points?|gates?|rating)\b/i;
export const asksAboutScore = (question: string) => SCORE_WORDS.test(question);

/** The scorecard comes from code. The AI never sees or states a score. */
export function answerScore(c: ReviewedCandidate, total: number): Answer {
  const s = c.score;
  return {
    coverage: null,
    summary: `${c.name}: rank ${c.rank} of ${total}, total ${s.total.toFixed(2)} (AR score ${s.arScore.toFixed(2)}, payroll ${s.payroll.points.toFixed(2)}). ${s.bothGatesMet ? "Both gates are met." : "One or both gates are not met or are unverified, which needs human review."}`,
    claims: CRITERIA.map((k) => cite(c, check(c, k))),
  };
}

/** Answers from saved facts. Every resume in the batch is checked, with no AI involved. */
export function answerBatch(plan: Plan, batch: Batch): Answer {
  const coverage = { reviewed: batch.candidates.length, notAssessed: batch.unassessed.length };

  if (plan.kind === "ranking") {
    const top = batch.candidates.slice(0, plan.limit ?? 10);
    return {
      coverage, summary: `Top ${top.length} by the Scoring Rules. Candidates who meet both gates are listed first.`,
      claims: top.flatMap((c) => [cite(c, {
        claim: `Rank ${c.rank}, total ${c.score.total.toFixed(2)}. ${check(c, "materials_invoicing").claim}`,
        label: check(c, "materials_invoicing").label, section: check(c, "materials_invoicing").section, quote: check(c, "materials_invoicing").quote,
      })]),
    };
  }

  if (plan.kind === "keyword") {
    const terms = plan.keywords.map((k) => k.trim()).filter((k) => k.length > 1);
    const pattern = terms.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${terms.map(escape).join("|")})(?![\\p{L}\\p{N}])`, "iu") : null;
    const claims = batch.candidates.flatMap((c) => {
      const lines = c.text.split("\n");
      const i = pattern ? lines.findIndex((l) => pattern.test(l)) : -1;
      return i < 0 ? [] : [cite(c, { claim: `Mentions ${lines[i].match(pattern!)![0]}`, label: "Documented", section: sectionAt(lines, i), quote: lines[i].trim().slice(0, 300) })];
    });
    return { coverage, claims, summary: `${claims.length} resume(s) mention ${terms.join(" or ") || "the search term"}. This is a text match, so check the excerpt for context.` };
  }

  const criteria = plan.criteria;
  const matches = batch.candidates
    .map((c) => ({ c, findings: criteria.map((k) => check(c, k)) }))
    .filter(({ findings }) => findings.every((f) => f.label !== MISSING));
  const sure = matches.filter((m) => m.findings.every((f) => f.label === "Documented"));
  const unsure = matches.filter((m) => !sure.includes(m));
  return {
    coverage,
    summary: `${criteria.map((k) => NAMES[k]).join(" and ")}: ${sure.length} documented, ${unsure.length} uncertain, ${batch.candidates.length - matches.length} not found.`,
    claims: [...sure, ...unsure].flatMap(({ c, findings }) => findings.map((f) => cite(c, f))),
  };
}
