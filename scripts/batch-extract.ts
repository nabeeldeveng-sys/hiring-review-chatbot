/**
 * Extracts every resume in data/resumes, saving each result so a stopped run can resume.
 * Usage: GEMINI_MODEL=... npx tsx --env-file=.env.local scripts/batch-extract.ts [names.txt]
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { MODEL_ID } from "../src/lib/ai/generate";
import { extractFacts } from "../src/lib/extraction/extract";
import { readPdf } from "../src/lib/extraction/pdf";
import { candidateNameFromFile, redact } from "../src/lib/extraction/redact";

const RESUMES = "data/resumes";
const REQUESTS_PER_MINUTE = Number(process.env.GEMINI_RPM ?? 12);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const out = path.join("data/extractions", MODEL_ID);
  await mkdir(out, { recursive: true });
  const list = process.argv[2];
  const files = list
    ? (await readFile(list, "utf8")).split("\n").filter(Boolean)
    : (await readdir(RESUMES)).filter((f) => f.endsWith(".pdf")).sort();
  const running: Promise<void>[] = [];
  let done = 0, failed = 0, skipped = 0;

  for (const file of files) {
    const target = path.join(out, `${file}.json`);
    if (existsSync(target)) { skipped++; continue; }
    const read = await readPdf(new Uint8Array(await readFile(path.join(RESUMES, file))));
    if (!read.ok) { console.log(`UNREADABLE ${file}: ${read.reason}`); continue; }
    const text = redact(read.text, candidateNameFromFile(file));
    running.push(
      extractFacts(text, { allowFallback: false })
        .then(async (extraction) => { await writeFile(target, JSON.stringify({ file, text, extraction }, null, 2)); done++; })
        .catch((e: Error) => { failed++; console.log(`FAILED ${file}: ${e.message.slice(0, 160)}`); }),
    );
    await sleep(60_000 / REQUESTS_PER_MINUTE);
  }
  await Promise.all(running);
  console.log({ model: MODEL_ID, done, failed, skipped });
}
main().catch((e) => { console.error(e); process.exit(1); });
