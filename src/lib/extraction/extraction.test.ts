import { describe, expect, it } from "vitest";
import { parseDate, parseRange } from "./dates";
import { redact } from "./redact";
import { degreeLevel, degreeStatus, guardDuty, guardExcel } from "./guards";
import type { Extraction } from "./schema";
import { toFacts } from "./to-facts";

describe("dates", () => {
  it.each([
    ["Mar 2021", 2021, 3, null], ["September 2024", 2024, 9, null], ["Sept. 2024", 2024, 9, null], ["03/2021", 2021, 3, null],
    ["3/15/2021", 2021, 3, 15], ["March 15, 2021", 2021, 3, 15], ["Jan '22", 2022, 1, null], ["2020", 2020, null, null],
  ])("%s", (s, year, month, day) => expect(parseDate(s)).toEqual({ year, month, day }));
  it("does not guess", () => expect(parseDate("Summer 2020")).toBeNull());
  it.each([
    ["10/2020  10/2021 Houston, United States", 2020, { year: 2021, month: 10, day: null }],
    ["July 2020 –August 2022", 2020, { year: 2022, month: 8, day: null }],
    ["March 15, 2021 to Current", 2021, "present"], ["2019-2021", 2019, { year: 2021, month: null, day: null }],
    ["Dec. 2022 – Feb. 2023", 2022, { year: 2023, month: 2, day: null }], ["03/2025", 2025, null],
    ["April 2025 ‐ Current", 2025, "present"], ["01/15/2020 - 02/20/2022", 2020, { year: 2022, month: 2, day: 20 }],
  ])("range %s", (s, year, end) => expect(parseRange(s)).toMatchObject({ start: { year }, end }));
  it("does not treat seasons as one job", () => expect(parseRange("Summers 2022 & 2023")).toEqual({ start: null, end: null }));
});

describe("redaction", () => {
  it("removes identity but keeps months and employers", () => {
    const out = redact("May Q. Hill\nmay@x.com | (713) 555-1234 | linkedin.com/in/may\nHill Steel, May 2021", "May Hill");
    expect(out).toBe("[candidate]\n[email] | [phone] | [link]\nHill Steel, May 2021");
  });
});

describe("redaction of unusual headings", () => {
  it.each([
    ["ROLAND\nTESTER\nSKILLS", "Roland Tester"], ["M A R I E T T A S A M P L E\nPAYROLL", "Marietta Sample"],
    ["Jo’Example Finch\nHouston", "Jo'Example Finch"], ["MELINDA PIKEKEY SKILLS", "Melinda Pike"], ["EM SAMPLER\nx", "Emmeline Sampler"],
    ["PIPPA MARLOW\nx", "Pippa Example"],
  ])("%j", (text, name) => expect(redact(text, name)).toMatch(/^\[candidate\]/));
});

describe("toFacts", () => {
  const text = "EXPERIENCE\nBilling Clerk, Acme Steel\nMar 2021 – Present\n• Issued customer invoices for steel\n parts";
  const extraction = (quote: string): Extraction => ({
    jobs: [{ employer: "Acme Steel", title: "Billing Clerk", datesAsWritten: "Mar 2021 – Present", section: "EXPERIENCE", summaryQuotes: [], duties: [{ category: "customer_invoicing_materials", quote, productQuote: "" }] }],
    degrees: [], excel: [],
  });
  it("keeps real quotes across line breaks", () => {
    const { facts, warnings } = toFacts(extraction("Issued customer invoices for steel parts"), text);
    expect(facts.jobs[0].duties).toHaveLength(1);
    expect(warnings).toEqual([]);
  });
  it("reads letter-spaced headings", () => {
    const spaced = { ...extraction("Issued customer invoices"), degrees: [{ degreeAsWritten: "B . S : A C C O U N T I N G", level: "bachelor" as const, dateAsWritten: "", section: "" }] };
    spaced.jobs[0].title = "B I L L I N G C L E R K";
    const { facts } = toFacts(spaced, text.replace("Billing Clerk", "B I L L I N G C L E R K") + "\nB . S : A C C O U N T I N G");
    expect(facts.jobs).toHaveLength(1);
    expect(facts.degrees[0].degreeAsWritten).toContain("ACCOUNTING");
  });
  it("drops invented quotes", () => {
    const { facts, warnings } = toFacts(extraction("Issued 500 invoices for aluminum"), text);
    expect(facts.jobs[0].duties).toHaveLength(0);
    expect(warnings).toHaveLength(1);
  });
});

describe("guards", () => {
  it("needs an Excel workflow to be described, not only named", () => {
    expect(guardExcel("substantiated_workflow", "Prepared weekly Excel reports.")).toBe("generic_mention");
    expect(guardExcel("substantiated_workflow", "● Record production commissions in Excel spreadsheets for payroll")).toBe("generic_mention");
    expect(guardExcel("substantiated_workflow", "Developed a spreadsheet to improve visibility into account aging")).toBe("substantiated_workflow");
  });
  it("does not count auditing as doing the work", () =>
    expect(guard("customer_invoicing_unclear", "Performed revenue-related audit procedures across invoices and collections")).toBeNull());
  it("needs the bachelor's level to be written", () => {
    const level = (degreeAsWritten: string) => degreeLevel({ degreeAsWritten, level: "bachelor", dateAsWritten: "", section: "" });
    expect(["Accounting & Business Management", "B.S. in Accounting", "BBA Accounting", "Bachelors in Accounting", "B . S : ACCOUNTING"].map(level))
      .toEqual(["other", "bachelor", "bachelor", "bachelor", "bachelor"]);
  });
  it("needs the Excel technique to be named", () => {
    expect(guardExcel("advanced_lookup", "Used Advanced Excel to analyze data")).toBe("generic_mention");
    expect(guardExcel("advanced_lookup", "VLOOKUP and XLOOKUP")).toBe("advanced_lookup");
  });
  const guard = (category: Parameters<typeof guardDuty>[0]["category"], quote: string, productQuote = "") => guardDuty({ category, quote, productQuote }, () => true);
  it.each([
    ["customer_invoicing_materials", "Sent invoices to the government", "", "customer_invoicing_unclear"],
    ["customer_invoicing_materials", "Issued customer invoices for steel plate", "", "customer_invoicing_materials"],
    ["customer_invoicing_materials", "Prepared customer invoices", "fuel tickets", "customer_invoicing_materials"],
    ["customer_invoicing_materials", "Handled logistics and sale of large sales", "", null],
    ["ar_account_reconciliation", "Reconciled accounts.", "", null],
    ["ar_account_reconciliation", "Reconciled customer accounts", "", "ar_account_reconciliation"],
    ["payroll_direct", "Process & post labor for the client", "", null],
    ["payroll_direct", "Entered employee time", "", "payroll_adjacent"],
    ["payroll_direct", "Processed weekly payroll", "", "payroll_direct"],
  ] as const)("%s: %s", (category, quote, product, expected) => expect(guard(category, quote, product)).toBe(expected));

  it.each([
    ["May 2025", "completed"], ["2015 - 2019", "completed"], ["", "completed"], ["Expected May 2027", "in_progress"], ["May 2027", "in_progress"],
    ["Aug 2024 - Present", "in_progress"], ["May 2026", "completed"], ["Dec 2026", "unclear"], ["2022 - 2026", "unclear"],
  ])("degree date %j", (dateAsWritten, status) =>
    expect(degreeStatus({ degreeAsWritten: "B.S. Accounting", level: "bachelor", dateAsWritten, section: "" })).toBe(status));
});
