import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { isBusyError, isQuotaError } from "../ai/generate";
import { db } from "../db/client";
import { resumes, type ResumeRow } from "../db/schema";
import { extractFacts } from "../extraction/extract";
import { readPdf } from "../extraction/pdf";
import { candidateNameFromFile, redact } from "../extraction/redact";

export const hashFile = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

function failureReason(error: unknown): string {
  if (isQuotaError(error)) return "AI usage limit reached; retry later";
  if (isBusyError(error)) return "AI service is busy; retry later";
  return "AI extraction failed; retry";
}

async function extractRow(id: string, text: string): Promise<ResumeRow> {
  const change = await extractFacts(text).then(
    (extraction) => ({ status: "ready" as const, reason: null, extraction }),
    (error) => {
      console.error("Extraction failed", id, error instanceof Error ? error.message : error);
      return { status: "failed" as const, reason: failureReason(error) };
    },
  );
  const [row] = await db().update(resumes).set(change).where(eq(resumes.id, id)).returning();
  return row;
}

export async function addResume(fileName: string, bytes: Uint8Array): Promise<{ row: ResumeRow; duplicate: boolean }> {
  const fileHash = hashFile(bytes);
  const read = await readPdf(bytes);
  const values = read.ok
    ? { fileName, fileHash, status: "pending" as const, reason: "Processing", redactedText: redact(read.text, candidateNameFromFile(fileName)), pages: read.pages }
    : { fileName, fileHash, status: "unreadable" as const, reason: read.reason };
  const [row] = await db().insert(resumes).values(values).onConflictDoNothing({ target: resumes.fileHash }).returning();
  if (!row) {
    const [existing] = await db().select().from(resumes).where(eq(resumes.fileHash, fileHash));
    return { row: existing, duplicate: true };
  }
  return { row: row.redactedText ? await extractRow(row.id, row.redactedText) : row, duplicate: false };
}

export async function retryResume(id: string): Promise<ResumeRow | null> {
  const [row] = await db().select().from(resumes).where(eq(resumes.id, id));
  if (!row?.redactedText || row.status === "ready") return row ?? null;
  return extractRow(row.id, row.redactedText);
}
