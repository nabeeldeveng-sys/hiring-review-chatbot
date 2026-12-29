import type { ScoreCard } from "../scoring/types";

/** Lists the ratings on which two independent extractions disagree. */
export function compareScores(main: ScoreCard, second: ScoreCard): string[] {
  const pairs: [string, string, string][] = [
    ["Materials invoicing", main.materialsInvoicing.rating, second.materialsInvoicing.rating],
    ["AR follow-through", main.arFollowThrough.rating, second.arFollowThrough.rating],
    ["Payroll", main.payroll.rating, second.payroll.rating],
    ["Vendor AP", main.vendorAp.rating, second.vendorAp.rating],
    ["Accounting degree", main.degreeGate.status, second.degreeGate.status],
    ["Advanced Excel", main.excelGate.status, second.excelGate.status],
  ];
  return pairs.filter(([, a, b]) => a !== b).map(([name, a, b]) => `${name}: a second AI reading gave ${b} instead of ${a}`);
}
