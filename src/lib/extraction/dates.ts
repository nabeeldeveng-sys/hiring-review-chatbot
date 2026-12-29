import type { PartialDate } from "../scoring/types";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const fullYear = (y: string) => (y.length === 4 ? Number(y) : Number(y) + (Number(y) > 50 ? 1900 : 2000));
const month = (n: string) => (Number(n) >= 1 && Number(n) <= 12 ? Number(n) : null);

const DATE_PATTERN =
  /(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,? ?(?:\d{1,2}(?:st|nd|rd|th)?,? \d{4}|'?\d{4}|'?\d{2})(?!\d)|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2} ?[/.-] ?\d{4}|\d{4}[/.-]\d{1,2}(?!\d)|(?<!\d)(?:19|20)\d{2}(?!\d)/gi;
const ONGOING = /\b(?:present|current|currently|now|today|ongoing|to date)\b/i;

/** Reads the first and last date in a range such as "10/2020 - 10/2021 Houston, TX". */
export function parseRange(written: string): { start: PartialDate | null; end: PartialDate | "present" | null } {
  const text = written.replace(/[’‘]/g, "'").replace(/\s+/g, " ");
  const dates = text.match(DATE_PATTERN) ?? [];
  // A season means the dates are not one continuous job.
  if (dates.length > 2 || /summer|winter|spring|fall|autumn/i.test(text)) return { start: null, end: null };
  const start = dates[0] ? parseDate(dates[0]) : null;
  if (ONGOING.test(text)) return { start, end: "present" };
  return { start, end: dates[1] ? parseDate(dates[1]) : null };
}

/** Parses one date exactly as written. Returns null rather than guessing. */
export function parseDate(written: string): PartialDate | null {
  const s = written.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ");
  let m = s.match(/^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/);
  if (m) {
    const i = MONTHS.indexOf(m[1].slice(0, 3));
    if (i >= 0) return { year: Number(m[3]), month: i + 1, day: Number(m[2]) };
  }
  m = s.match(/^([a-z]{3,9})\.?,? ?(?:of )?'?(\d{4}|\d{2})$/);
  if (m) {
    const i = MONTHS.indexOf(m[1].slice(0, 3));
    return i >= 0 ? { year: fullYear(m[2]), month: i + 1, day: null } : null;
  }
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/); // US order
  if (m && month(m[1])) return { year: fullYear(m[3]), month: month(m[1]), day: Number(m[2]) };
  m = s.match(/^(\d{1,2}) ?[/.-] ?(\d{4}|\d{2})$/);
  if (m && month(m[1])) return { year: fullYear(m[2]), month: month(m[1]), day: null };
  m = s.match(/^(\d{4})[/.-](\d{1,2})$/);
  if (m && month(m[2])) return { year: Number(m[1]), month: month(m[2]), day: null };
  m = s.match(/^(\d{4})$/);
  return m ? { year: Number(m[1]), month: null, day: null } : null;
}
