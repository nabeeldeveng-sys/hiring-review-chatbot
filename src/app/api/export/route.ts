import { connection } from "next/server";
import { createWorkbook } from "@/lib/export/workbook";
import { loadBatch } from "@/lib/review/batch";

export async function GET() {
  await connection();
  return new Response(await createWorkbook(await loadBatch()), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="hiring-review-ranking.xlsx"',
    },
  });
}
