/** Facts extracted from a resume. Contains no points, ratings or ranking. */
export interface Evidence {
  /** Verbatim excerpt from the resume. */
  quote: string;
  /** Section heading as it appears in the resume. */
  section: string;
}

export interface PartialDate {
  year: number;
  /** 1-12, or null when the resume only gives a year. */
  month: number | null;
  day: number | null;
}

export type DutyFact = Evidence &
  (
    | { kind: "customer_invoicing"; covers: "materials" | "labor_or_service_only" | "unclear" }
    | { kind: "ar_follow_through"; activity: "account_reconciliation" | "cash_application" | "collections" | "unclear" }
    | { kind: "payroll"; involvement: "direct" | "adjacent" }
    | { kind: "vendor_ap"; involvement: "direct" | "unclear" }
  );

export interface JobFacts {
  employer: string;
  title: string;
  /** Dates exactly as written, e.g. "Mar 2021 – Present". */
  datesAsWritten: string;
  start: PartialDate | null;
  end: PartialDate | "present" | null;
  duties: DutyFact[];
}

export interface DegreeFact extends Evidence {
  level: "associate" | "bachelor" | "master_or_higher" | "other";
  status: "completed" | "in_progress" | "unclear";
  /** Degree, major and concentration exactly as written. */
  degreeAsWritten: string;
}

export interface ExcelFact extends Evidence {
  kind:
    | "pivot_tables"
    | "advanced_lookup"
    | "power_query"
    | "macros_vba"
    | "substantiated_workflow"
    | "generic_mention"
    | "does_not_use_excel";
}

export interface ResumeFacts {
  jobs: JobFacts[];
  degrees: DegreeFact[];
  excel: ExcelFact[];
}

export type Rating = "Yes" | "Maybe" | "No";
export type GateStatus = "Met" | "Unverified" | "Documented mismatch";

export interface Tenure {
  /** Null when the dates are too vague to give a single number. */
  months: number | null;
  status: "qualifies" | "excluded" | "uncertain";
  explanation: string;
}

export interface CitedDuty extends Evidence {
  employer: string;
  title: string;
  datesAsWritten: string;
  tenure: Tenure;
}

export interface CriterionResult {
  rating: Rating;
  points: number;
  maxPoints: number;
  /** Always set when the rating is Maybe. */
  missingFact: string | null;
  evidence: CitedDuty[];
  excludedByTenure: CitedDuty[];
}

export interface GateResult {
  status: GateStatus;
  reason: string;
  evidence: Evidence[];
}

export interface ScoreCard {
  materialsInvoicing: CriterionResult;
  arFollowThrough: CriterionResult;
  arScore: number;
  payroll: CriterionResult;
  vendorAp: CriterionResult;
  degreeGate: GateResult;
  excelGate: GateResult;
  bothGatesMet: boolean;
  total: number;
}
