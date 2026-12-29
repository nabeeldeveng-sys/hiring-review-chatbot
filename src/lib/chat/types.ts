export type Label = "Documented" | "Uncertain" | "Not found in reviewed documents";

export interface Claim {
  candidate: string;
  claim: string;
  label: Label;
  fileName: string;
  section: string | null;
  quote: string | null;
}
export interface Answer {
  summary: string;
  claims: Claim[];
  /** How many resumes were checked and how many could not be. */
  coverage: { reviewed: number; notAssessed: number } | null;
}
