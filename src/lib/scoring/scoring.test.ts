import { describe, expect, it } from "vitest";
import { lastName, rankCandidates } from "./rank";
import { degreeGate, excelGate, scoreResume } from "./score";
import { calculateTenure } from "./tenure";
import type { DegreeFact, DutyFact, ExcelFact, JobFacts, PartialDate } from "./types";

const d = (year: number, month: number | null = null, day: number | null = null): PartialDate => ({ year, month, day });
const ev = { quote: "q", section: "Experience" };
const materials: DutyFact = { ...ev, kind: "customer_invoicing", covers: "materials" };
const unclearInvoices: DutyFact = { ...ev, kind: "customer_invoicing", covers: "unclear" };
const serviceOnly: DutyFact = { ...ev, kind: "customer_invoicing", covers: "labor_or_service_only" };
const cash: DutyFact = { ...ev, kind: "ar_follow_through", activity: "cash_application" };
const payroll: DutyFact = { ...ev, kind: "payroll", involvement: "direct" };
const payrollTax: DutyFact = { ...ev, kind: "payroll", involvement: "adjacent" };
const ap: DutyFact = { ...ev, kind: "vendor_ap", involvement: "direct" };
const job = (duties: DutyFact[], start: PartialDate | null = d(2021, 3), end: JobFacts["end"] = "present"): JobFacts =>
  ({ employer: "E", title: "T", datesAsWritten: "x", start, end, duties });
const score = (...jobs: JobFacts[]) => scoreResume({ jobs, degrees: [], excel: [] });

describe("tenure", () => {
  it.each([
    [d(2026, 4), d(2026, 11), 7, "excluded"],
    [d(2024, 1), d(2025, 1), 12, "qualifies"],
    [d(2021, 3), "present", 69, "qualifies"],
    [d(2025, 12), "present", 12, "qualifies"],
    [d(2026, 1), "present", 11, "excluded"],
    [d(2024, 1, 20), d(2025, 1, 10), 11, "excluded"],
  ] as const)("%o to %o", (start, end, months, status) => {
    expect(calculateTenure({ start, end })).toMatchObject({ months, status });
  });
  it("handles year-only and missing dates", () => {
    expect(calculateTenure({ start: d(2020), end: d(2023) }).status).toBe("qualifies");
    expect(calculateTenure({ start: d(2022), end: d(2023) }).status).toBe("uncertain");
    expect(calculateTenure({ start: d(2023), end: d(2023) }).status).toBe("excluded");
    expect(calculateTenure({ start: null, end: "present" }).status).toBe("uncertain");
  });
});

describe("points", () => {
  it("gives full marks", () => expect(score(job([materials, cash, payroll])).total).toBe(100));
  it("gives half marks and states the missing fact", () => {
    const s = score(job([unclearInvoices, payrollTax]));
    expect(s.total).toBe(45);
    expect(s.materialsInvoicing.missingFact).toMatch(/materials/);
    expect(s.payroll.points).toBe(12.5);
  });
  it("gives 0 for service-only billing", () => expect(score(job([serviceOnly])).total).toBe(0));
  it("never scores vendor AP", () => {
    expect(score(job([ap]))).toMatchObject({ total: 0, vendorAp: { rating: "Yes", points: 0 } });
  });
  it("does not stack jobs", () => expect(score(job([materials]), job([materials])).total).toBe(65));
  it("uses the strongest rating", () => expect(score(job([unclearInvoices]), job([materials])).total).toBe(65));
  it("does not add short jobs together", () => {
    const s = score(job([materials], d(2024, 1), d(2024, 9)), job([materials], d(2024, 9), d(2025, 6)));
    expect(s.total).toBe(0);
    expect(s.materialsInvoicing.excludedByTenure).toHaveLength(2);
  });
  it("rates unclear tenure as Maybe", () => {
    const s = score(job([materials], d(2022), d(2023)));
    expect(s.materialsInvoicing).toMatchObject({ rating: "Maybe", points: 32.5 });
    expect(s.materialsInvoicing.missingFact).toMatch(/tenure/);
  });
});

describe("gates", () => {
  const deg = (degreeAsWritten: string, over: Partial<DegreeFact> = {}): DegreeFact =>
    ({ ...ev, level: "bachelor", status: "completed", degreeAsWritten, ...over });
  it.each([
    [[deg("B.S. in Accounting")], "Met"],
    [[deg("B.A. in Business Administration, Concentration in Accounting")], "Met"],
    [[deg("BS Accountancy")], "Met"],
    [[deg("B.S. in Finance")], "Documented mismatch"],
    [[deg("B.S. in Finance, Minor in Accounting")], "Documented mismatch"],
    [[deg("B.S. in Accounting", { status: "in_progress" })], "Unverified"],
    [[deg("A.S. in Accounting", { level: "associate" })], "Unverified"],
    [[], "Unverified"],
  ] as const)("degree %#", (degrees, status) => expect(degreeGate([...degrees]).status).toBe(status));

  const xl = (...kinds: ExcelFact["kind"][]) => kinds.map((kind) => ({ ...ev, kind }));
  it.each([
    [xl("pivot_tables", "advanced_lookup"), "Met"],
    [xl("power_query"), "Met"],
    [xl("pivot_tables"), "Unverified"],
    [xl("generic_mention"), "Unverified"],
    [xl(), "Unverified"],
    [xl("does_not_use_excel"), "Documented mismatch"],
  ] as const)("excel %#", (facts, status) => expect(excelGate(facts).status).toBe(status));
});

describe("ranking", () => {
  const c = (name: string, total: number, bothGatesMet = false) => ({ name, score: { total, bothGatesMet } });
  it("shares ranks, skips the next, and sorts ties by last name", () => {
    const r = rankCandidates([c("A Zed", 50), c("B Low", 10), c("C Top", 90), c("D Mid", 70), c("Z Adams", 50)]);
    expect(r.map((x) => [x.rank, x.name])).toEqual([[1, "C Top"], [2, "D Mid"], [3, "Z Adams"], [3, "A Zed"], [5, "B Low"]]);
  });
  it("lists the both-gates group first and never ties across groups", () => {
    const r = rankCandidates([c("A A", 100), c("B B", 20, true), c("C C", 20)]);
    expect(r.map((x) => [x.rank, x.name])).toEqual([[1, "B B"], [2, "A A"], [3, "C C"]]);
  });
  it.each([["Ana De La Vega", "De La Vega"], ["Mei (Sam) Tan", "Tan"], ["Ann Lee, CPA", "Lee"], ["Bob Ray Jr.", "Ray"]])(
    "last name of %s", (n, l) => expect(lastName(n)).toBe(l));
});
