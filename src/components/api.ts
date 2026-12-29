import type { ReviewedCandidate, UnassessedFile } from "@/lib/review/batch";

export type CandidateSummary = Omit<ReviewedCandidate, "facts" | "text">;
export interface BatchSummary { candidates: CandidateSummary[]; unassessed: UnassessedFile[] }

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error ?? `Request failed (${response.status})`);
  return body as T;
}
