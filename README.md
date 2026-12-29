# Resume review chatbot

An evidence-based resume review tool for an Excel & Cost Accountant role. It reads a batch of PDF resumes, scores them with fixed rules, ranks them, and answers questions with citations. It supports a human review and does not make hiring decisions.

Built by Nabeel Ahmad as a trial project.

## How it works

1. **Read.** `unpdf` extracts the text. Files with no readable text are listed separately with the reason and never get a score.
2. **Redact.** Code removes the name, email, phone number, links and street address before any text goes to the AI.
3. **Extract.** Gemini copies out jobs, dates, duties, degrees and Excel evidence as quotes. Its output format has no field for points or rank.
4. **Verify.** Code drops any quote that is not in the resume, and corrects categories the quoted words do not support. For example, materials invoicing needs a quoted product.
5. **Score.** Plain TypeScript works out tenure, ratings, points, gates and rank. Scores are recalculated from the saved facts on every request.
6. **Ask.** For batch questions, the AI only works out what is being asked. Code then checks every resume. For questions about one candidate, every quote is checked before it is shown.

| Folder | Purpose |
| --- | --- |
| `src/lib/scoring` | Scoring Rules. No AI, network or database code |
| `src/lib/extraction` | PDF reading, redaction, AI extraction and verification |
| `src/lib/ai` | Gemini calls and switching models when one is unavailable |
| `src/lib/review` | Processing, batch loading and instruction detection |
| `src/lib/chat` | Question answering |
| `src/lib/export` | Excel file with Ranking, Evidence and Scoring Rules tabs |
| `src/app`, `src/components` | API routes and interface |

## Run it

Needs Node.js 22, a Gemini API key and a Postgres database (Neon).

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run db:migrate
npm run dev
```

| Variable | Purpose |
| --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini API key |
| `GEMINI_MODEL` | Optional. Defaults to `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODELS` | Optional. Models to try when the main one is out of quota or busy |
| `DATABASE_URL` | Neon Postgres connection string |
| `APP_PASSWORD` | Password for the site. The site stays closed without it |

`npm test` runs the tests.

### Large batches

The free Gemini tier limits requests per minute. To process a folder of resumes slowly and resumably, put the PDFs in `data/resumes` (ignored by git), then run:

```bash
GEMINI_MODEL=gemini-3.5-flash-lite npx tsx --env-file=.env.local scripts/batch-extract.ts
GEMINI_MODEL=gemini-3.1-flash-lite npx tsx --env-file=.env.local scripts/batch-extract.ts
npx tsx --env-file=.env.local scripts/import-extractions.ts gemini-3.5-flash-lite gemini-3.1-flash-lite
```

The second model is a cross-check. Where the two lead to different ratings, the candidate is marked for a person to check.

## Where the rules needed interpretation

- **Unclear dates.** If the dates do not show whether a job reached 12 months (for example "2022 – 2023"), its duties are rated Maybe and the reason is shown.
- **Degree dates.** A listed degree with no date or caveat counts as completed. One dated December 2026, or 2026 with no month, is unverified.
- **PivotTables or lookups alone.** The rules ask for both together, so one alone is unverified.
- **Excel workflows.** The resume must describe what was built. "Prepared weekly Excel reports" or recording data in Excel is unverified.
- **Degree level.** "Accounting, 2010 - 2014" with no degree named is unverified.
- **Audit work.** Auditing invoices or payroll does not count as doing that work.
- **VBA or macros.** Counted as a concrete advanced technique.

## Known limits

- Scanned resumes are reported as unreadable. There is no OCR yet.
- The AI can miss a duty or misjudge ambiguous wording. The evidence panel is there so a person can check.
- Keyword answers are text matches and do not judge context.
- Everyone with the password shares one batch.

Resumes are personal data. They are not in this repository.
