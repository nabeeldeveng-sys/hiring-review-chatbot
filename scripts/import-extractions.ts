/**
 * Loads saved batch extractions into the database, noting where a second model disagrees.
 * Usage: npx tsx --env-file=.env.local scripts/import-extractions.ts <main-model> <second-model>
 */
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../src/lib/db/client";
import { resumes } from "../src/lib/db/schema";
import { readPdf } from "../src/lib/extraction/pdf";
import { extractionSchema, type Extraction } from "../src/lib/extraction/schema";
import { toFacts } from "../src/lib/extraction/to-facts";
import { compareScores } from "../src/lib/review/compare";
import { hashFile } from "../src/lib/review/process";
import { scoreResume } from "../src/lib/scoring/score";

interface Saved { text: string; extraction: Extraction }

async function load(model: string, file: string): Promise<Saved | null> {
  const target = path.join("data/extractions", model, `${file}.json`);
  if (!existsSync(target)) return null;
  const saved = JSON.parse(await readFile(target, "utf8")) as Saved;
  return { text: saved.text, extraction: extractionSchema.parse(saved.extraction) };
}

async function main() {
  const [mainModel, secondModel] = process.argv.slice(2);
  if (!mainModel || !secondModel) throw new Error("Give the main and second model names");
  const count = { ready: 0, unreadable: 0, failed: 0, disagreements: 0 };
  for (const file of (await readdir("data/resumes")).filter((f) => f.endsWith(".pdf")).sort()) {
    const bytes = new Uint8Array(await readFile(path.join("data/resumes", file)));
    const fileHash = hashFile(bytes);
    const read = await readPdf(bytes);
    const saved = read.ok ? await load(mainModel, file) : null;
    const second = saved && (await load(secondModel, file));
    const score = (s: Saved) => scoreResume(toFacts(s.extraction, s.text).facts);
    const reviewNotes = saved && second ? compareScores(score(saved), score(second)) : [];
    const values = {
      fileName: file, fileHash, reviewNotes,
      status: !read.ok ? ("unreadable" as const) : saved ? ("ready" as const) : ("failed" as const),
      reason: !read.ok ? read.reason : saved ? null : "AI extraction failed; retry",
      redactedText: saved?.text ?? null, pages: read.ok ? read.pages : null, extraction: saved?.extraction ?? null,
    };
    await db().insert(resumes).values(values).onConflictDoUpdate({ target: resumes.fileHash, set: values });
    count[values.status]++;
    if (reviewNotes.length) count.disagreements++;
  }
  console.log(count);
}
main().catch((e) => { console.error(e); process.exit(1); });
