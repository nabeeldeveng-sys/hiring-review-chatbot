import { connection, NextResponse } from "next/server";
import { loadBatch } from "@/lib/review/batch";
import { addResume } from "@/lib/review/process";

export const maxDuration = 60;
const MAX_BYTES = 4 * 1024 * 1024;

export async function GET() {
  await connection();
  const { candidates, unassessed } = await loadBatch();
  return NextResponse.json({ candidates: candidates.map(({ id, name, fileName, rank, score, notes }) => ({ id, name, fileName, rank, score, notes })), unassessed });
}

/** One file per request; the browser sends a large batch a few files at a time. */
export async function POST(request: Request) {
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file was sent" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "File is larger than 4 MB" }, { status: 413 });
  const { row, duplicate } = await addResume(file.name, new Uint8Array(await file.arrayBuffer()));
  return NextResponse.json({ id: row.id, fileName: file.name, status: row.status, reason: row.reason, duplicateOf: duplicate ? row.fileName : null });
}
