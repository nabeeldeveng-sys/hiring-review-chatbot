import { NextResponse } from "next/server";
import { z } from "zod";
import { retryResume } from "@/lib/review/process";

export const maxDuration = 60;

export async function POST(_request: Request, context: RouteContext<"/api/resumes/[id]/retry">) {
  const { id } = await context.params;
  const row = z.uuid().safeParse(id).success ? await retryResume(id) : null;
  if (!row) return NextResponse.json({ error: "Resume not found" }, { status: 404 });
  return NextResponse.json({ id: row.id, status: row.status, reason: row.reason });
}
