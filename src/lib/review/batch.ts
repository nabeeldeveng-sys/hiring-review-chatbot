import { asc } from "drizzle-orm";
import { db } from "../db/client";
import { resumes, type ResumeRow } from "../db/schema";
import { candidateNameFromFile } from "../extraction/redact";
import { toFacts } from "../extraction/to-facts";
import { rankCandidates } from "../scoring/rank";
import { scoreResume } from "../scoring/score";
import type { ResumeFacts, ScoreCard } from "../scoring/types";
import { findInstructionText } from "./injection";

export interface ReviewedCandidate {
  id: string;
  name: string;
  fileName: string;
  rank: number;
  facts: ResumeFacts;
  score: ScoreCard;
  notes: string[];
  text: string;
}
export interface UnassessedFile { id: string; fileName: string; status: ResumeRow["status"]; reason: string }
export interface Batch { candidates: ReviewedCandidate[]; unassessed: UnassessedFile[] }

/** Pure: facts, scores and ranks are recalculated from the saved extraction every time. */
export function buildBatch(rows: ResumeRow[]): Batch {
  const unassessed: UnassessedFile[] = [];
  const scored: Omit<ReviewedCandidate, "rank">[] = [];
  for (const row of rows) {
    if (row.status !== "ready" || !row.extraction || !row.redactedText) {
      unassessed.push({ id: row.id, fileName: row.fileName, status: row.status, reason: row.reason ?? "Not processed yet" });
      continue;
    }
    const { facts, warnings } = toFacts(row.extraction, row.redactedText);
    const instructions = findInstructionText(row.redactedText).map((l) => `Instruction-like text ignored: "${l.slice(0, 120)}"`);
    scored.push({
      id: row.id, name: candidateNameFromFile(row.fileName), fileName: row.fileName,
      facts, score: scoreResume(facts), notes: [...instructions, ...row.reviewNotes, ...warnings], text: row.redactedText,
    });
  }
  return { candidates: rankCandidates(scored), unassessed };
}

export async function loadBatch(): Promise<Batch> {
  return buildBatch(await db().select().from(resumes).orderBy(asc(resumes.fileName)));
}
