import type { JobFacts, PartialDate, Tenure } from "./types";

export const EVALUATION_DATE = { year: 2026, month: 12, day: 16 } as const;
export const MIN_TENURE_MONTHS = 12;

/** Smallest and largest number of elapsed months the written dates allow. */
function elapsedRange(start: PartialDate, end: PartialDate): [number, number] {
  const years = (end.year - start.year) * 12;
  const min = years + (end.month ?? 1) - (start.month ?? 12);
  const max = years + (end.month ?? 12) - (start.month ?? 1);
  // Only exact dates on both sides can show that the last month is incomplete.
  const incomplete =
    start.month !== null && end.month !== null &&
    start.day !== null && end.day !== null && end.day < start.day ? 1 : 0;
  return [min - incomplete, max - incomplete];
}

export function calculateTenure(job: Pick<JobFacts, "start" | "end">): Tenure {
  if (!job.start || !job.end) {
    return { months: null, status: "uncertain", explanation: "start or end date is not stated" };
  }
  const end = job.end === "present" ? EVALUATION_DATE : job.end;
  const [min, max] = elapsedRange(job.start, end);
  if (max < 0) {
    return { months: null, status: "uncertain", explanation: "end date is before start date" };
  }
  const months = min === max ? min : null;
  const label = months === null ? `${Math.max(0, min)}–${max} months` : `${months} months`;
  if (min >= MIN_TENURE_MONTHS) return { months, status: "qualifies", explanation: label };
  if (max < MIN_TENURE_MONTHS) return { months, status: "excluded", explanation: label };
  return {
    months, status: "uncertain",
    explanation: `${label}; the dates do not show whether the job lasted ${MIN_TENURE_MONTHS} months`,
  };
}
