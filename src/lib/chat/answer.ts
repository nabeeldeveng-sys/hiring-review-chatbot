import type { Batch } from "../review/batch";
import { answerBatch, answerScore, asksAboutScore } from "./batch-answer";
import { answerAboutCandidate } from "./candidate-answer";
import { findCandidates, maskName } from "./find-candidate";
import { planQuestion } from "./plan";
import type { Answer } from "./types";

const plain = (summary: string): Answer => ({ summary, claims: [], coverage: null });

export async function answerQuestion(question: string, batch: Batch, selectedId?: string): Promise<Answer> {
  if (!batch.candidates.length) return plain("No readable resumes have been uploaded yet.");
  const selected = batch.candidates.find((c) => c.id === selectedId);
  const named = findCandidates(question, batch.candidates);
  const target = named.length === 1 ? named[0] : named.length === 0 ? selected : undefined;
  if (target && asksAboutScore(question)) return answerScore(target, batch.candidates.length);
  if (target) return answerAboutCandidate(maskName(question, target.name), target);
  if (named.length > 1) return plain(`Which candidate do you mean: ${named.slice(0, 8).map((c) => c.name).join(", ")}?`);

  const plan = await planQuestion(question);
  if (plan.kind === "one_candidate") return plain("Which candidate? Use their name as shown in the ranking, or pick them from the list.");
  if (plan.kind === "unsupported" || (plan.kind === "criteria" && !plan.criteria.length)) {
    return plain("I can only answer job-related questions about the uploaded resumes, such as experience, dates, degrees, skills and scores.");
  }
  return answerBatch(plan, batch);
}
