import ExcelJS from "exceljs";
import type { Batch, ReviewedCandidate } from "../review/batch";
import type { CriterionResult, GateResult } from "../scoring/types";

/** Stops resume text from being run as a spreadsheet formula. */
const safe = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

const RULES: [string, string][] = [
  ["Evaluation date", "December 16, 2026"],
  ["Customer materials invoicing", "65 points. Personally prepared, processed or issued customer invoices for physical products or materials."],
  ["AR follow-through", "10 points. Customer-account reconciliation, cash application or collections."],
  ["Payroll", "25 points. Direct, hands-on employee payroll processing."],
  ["Vendor AP", "0 points. Displayed only."],
  ["Ratings", "Yes = full points; Maybe = half points, with the missing fact stated; No = 0."],
  ["Tenure", "One job must last at least 12 elapsed calendar months. Short jobs are never added together."],
  ["Combining jobs", "The strongest eligible rating from any single job is used. Jobs do not stack."],
  ["Total", "Materials invoicing + AR follow-through + payroll. Maximum 100."],
  ["Accounting degree gate", "Met: bachelor's with an Accounting major or concentration. Another field: documented mismatch. Otherwise unverified."],
  ["Advanced Excel gate", "Met: PivotTables with advanced lookups, Power Query, or a substantiated workflow. A generic mention is unverified."],
  ["Ranking", "Both gates met first, then total. Ties share a rank, are listed by last name, and the next rank skips."],
  ["Our interpretation: unclear dates", "If the written dates do not show whether a job reached 12 months, its duties are rated Maybe, never Yes or No."],
  ["Our interpretation: Excel workflows", "The resume must describe what was built. Recording data in Excel, or only naming reports, is unverified."],
  ["Our interpretation: audit work", "Auditing invoices or payroll does not count as doing that work."],
  ["Our interpretation: VBA", "Named Excel macros or VBA count as a concrete advanced technique."],
];

function evidenceRows(c: ReviewedCandidate) {
  const criterion = (name: string, r: CriterionResult) => {
    const row = (e: CriterionResult["evidence"][number], rating: string) => ({
      rank: c.rank, name: c.name, file: c.fileName, item: name, rating, title: safe(e.title), employer: safe(e.employer),
      dates: safe(e.datesAsWritten), tenure: e.tenure.explanation, section: safe(e.section), quote: safe(e.quote), note: r.missingFact ?? "",
    });
    return [...r.evidence.map((e) => row(e, r.rating)), ...r.excludedByTenure.map((e) => ({ ...row(e, "Excluded by tenure"), note: "" }))];
  };
  const gate = (name: string, g: GateResult) =>
    (g.evidence.length ? g.evidence : [{ section: "", quote: "" }]).map((e) => ({
      rank: c.rank, name: c.name, file: c.fileName, item: name, rating: g.status, section: safe(e.section), quote: safe(e.quote), note: g.reason,
    }));
  return [
    ...criterion("Customer materials invoicing", c.score.materialsInvoicing), ...criterion("AR follow-through", c.score.arFollowThrough),
    ...criterion("Payroll", c.score.payroll), ...criterion("Vendor AP", c.score.vendorAp),
    ...gate("Accounting degree gate", c.score.degreeGate), ...gate("Advanced Excel gate", c.score.excelGate),
  ];
}

export async function createWorkbook(batch: Batch): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const add = (name: string, columns: [string, string, number][]) => {
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = columns.map(([header, key, width]) => ({ header, key, width }));
    ws.getRow(1).font = { bold: true };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE3EEE8" } };
    return ws;
  };

  const ranking = add("Ranking", [
    ["Rank", "rank", 7], ["Candidate", "name", 28], ["Both gates met", "both", 15], ["Total", "total", 9],
    ["Materials invoicing", "inv", 19], ["Invoicing points", "invP", 16], ["AR follow-through", "ar", 18], ["AR follow-through points", "arP", 23],
    ["Combined AR score", "arScore", 19], ["Payroll", "pay", 10], ["Payroll points", "payP", 15], ["Vendor AP (0 points)", "ap", 20],
    ["Accounting degree", "deg", 21], ["Advanced Excel", "xl", 21], ["Missing facts", "missing", 60], ["Review notes", "notes", 60], ["Resume file", "file", 32],
  ]);
  for (const c of batch.candidates) {
    const s = c.score;
    ranking.addRow({
      rank: c.rank, name: c.name, both: s.bothGatesMet ? "Yes" : "No", total: s.total, inv: s.materialsInvoicing.rating, invP: s.materialsInvoicing.points,
      ar: s.arFollowThrough.rating, arP: s.arFollowThrough.points, arScore: s.arScore, pay: s.payroll.rating, payP: s.payroll.points, ap: s.vendorAp.rating,
      deg: s.degreeGate.status, xl: s.excelGate.status, file: c.fileName, notes: safe(c.notes.join("\n")),
      missing: ([["Invoicing", s.materialsInvoicing], ["AR", s.arFollowThrough], ["Payroll", s.payroll]] as const)
        .filter(([, r]) => r.missingFact).map(([n, r]) => `${n}: ${r.missingFact}`).join("\n"),
    });
  }
  for (const key of ["total", "invP", "arP", "arScore", "payP"]) ranking.getColumn(key).numFmt = "0.00";
  ranking.autoFilter = { from: "A1", to: { row: 1, column: ranking.columnCount } };
  if (batch.unassessed.length) {
    ranking.addRow({});
    ranking.addRow({ name: "Could not be assessed (not scored)" }).font = { bold: true };
    for (const f of batch.unassessed) ranking.addRow({ name: f.fileName, missing: f.reason, file: f.fileName });
  }

  const evidence = add("Evidence", [
    ["Rank", "rank", 7], ["Candidate", "name", 28], ["Item", "item", 28], ["Rating", "rating", 20], ["Job title", "title", 30], ["Employer", "employer", 30],
    ["Dates as written", "dates", 24], ["Calculated tenure", "tenure", 26], ["Section", "section", 24], ["Quote from resume", "quote", 90], ["Note", "note", 50], ["Resume file", "file", 32],
  ]);
  for (const c of batch.candidates) evidence.addRows(evidenceRows(c));
  const rules = add("Scoring Rules", [["Rule", "rule", 34], ["Detail", "detail", 120]]);
  rules.addRows(RULES.map(([rule, detail]) => ({ rule, detail })));
  for (const ws of [ranking, evidence, rules]) ws.eachRow((r) => { r.alignment = { vertical: "top", wrapText: true }; });
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
