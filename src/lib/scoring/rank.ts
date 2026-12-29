import type { ScoreCard } from "./types";

export interface Rankable { name: string; score: Pick<ScoreCard, "bothGatesMet" | "total"> }

const SUFFIX = /^(?:jr|sr|ii|iii|iv|cpa|mba|cma|ea)\.?$/i;
const PARTICLES = new Set(["de", "del", "la", "las", "los", "van", "von", "der", "den", "di", "da", "dos", "st."]);

/** "Ana De La Vega" -> "De La Vega"; "Ann Lee, CPA" -> "Lee". */
export function lastName(fullName: string): string {
  const parts = fullName.replace(/\([^)]*\)/g, " ").split(",")[0].trim().split(/\s+/);
  while (parts.length > 1 && SUFFIX.test(parts[parts.length - 1])) parts.pop();
  let i = parts.length - 1;
  while (i > 1 && PARTICLES.has(parts[i - 1].toLowerCase())) i--;
  return parts.slice(i).join(" ");
}

/** Both-gates group first, then total. Ties share a rank and the next rank skips. */
export function rankCandidates<T extends Rankable>(candidates: T[]): (T & { rank: number })[] {
  const sorted = [...candidates].sort(
    (a, b) =>
      Number(b.score.bothGatesMet) - Number(a.score.bothGatesMet) ||
      b.score.total - a.score.total ||
      lastName(a.name).localeCompare(lastName(b.name), "en", { sensitivity: "base" }) ||
      a.name.localeCompare(b.name, "en"),
  );
  let rank = 0;
  return sorted.map((c, i) => {
    const prev = sorted[i - 1];
    const tied = prev && prev.score.bothGatesMet === c.score.bothGatesMet && prev.score.total === c.score.total;
    if (!tied) rank = i + 1;
    return { ...c, rank };
  });
}
