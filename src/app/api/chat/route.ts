import { NextResponse } from "next/server";
import { z } from "zod";
import { answerQuestion } from "@/lib/chat/answer";
import { loadBatch } from "@/lib/review/batch";

export const maxDuration = 60;
const bodySchema = z.object({ question: z.string().trim().min(2).max(1000), candidateId: z.uuid().optional() });

export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Please enter a question" }, { status: 400 });
  try {
    return NextResponse.json(await answerQuestion(body.data.question, await loadBatch(), body.data.candidateId));
  } catch (error) {
    console.error("Chat failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "The AI service did not respond. Please try again in a minute." }, { status: 503 });
  }
}
