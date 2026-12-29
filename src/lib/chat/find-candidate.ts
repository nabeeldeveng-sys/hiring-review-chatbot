import type { ReviewedCandidate } from "../review/batch";

const words = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘']s\b/g, "").match(/[\p{L}'’-]+/gu) ?? [];

/** Finds people named in the question. Two matching name words beat one. */
export function findCandidates<T extends Pick<ReviewedCandidate, "name">>(question: string, candidates: T[]): T[] {
  const asked = new Set(words(question));
  let best = 0;
  let found: T[] = [];
  for (const c of candidates) {
    const hits = words(c.name).filter((w) => w.length > 2 && asked.has(w)).length;
    if (hits > best) { best = hits; found = [c]; }
    else if (hits && hits === best) found.push(c);
  }
  // One shared word is only a name if it was typed with a capital letter.
  if (best === 1) {
    const capitalised = new Set(words((question.match(/(?<=\S\s+)\p{Lu}[\p{L}'’-]+/gu) ?? []).join(" ")));
    found = found.filter((c) => words(c.name).some((w) => w.length > 2 && capitalised.has(w)));
  }
  return found;
}

/** Hides the person's name before the question goes to the AI. */
export function maskName(question: string, name: string): string {
  const parts = new Set(words(name));
  return question.replace(/[\p{L}'’-]+/gu, (w) => (words(w).some((x) => parts.has(x) && x.length > 2) ? "[candidate]" : w))
    .replace(/\[candidate\](?:\s+\[candidate\])+/g, "[candidate]");
}
