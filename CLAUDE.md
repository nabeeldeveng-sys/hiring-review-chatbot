# Resume review chatbot

Next.js app that reads resumes, scores them with fixed rules, ranks them and answers questions with citations.
The core requirement is that the AI only copies facts. Code decides every rating, point and rank.

@AGENTS.md

## Stack

Next.js 16 (App Router) · TypeScript (strict) · Tailwind 4 · AI SDK 7 with Gemini · Zod · Drizzle + Neon Postgres · unpdf · ExcelJS · Vitest

## Commands

```bash
npm run dev              # http://localhost:3000
npm run lint             # eslint
npm run typecheck        # tsc --noEmit
npm test                 # unit tests (co-located *.test.ts)
npm run db:generate      # create a migration from src/lib/db/schema.ts
npm run db:migrate       # apply migrations
npm run verify           # lint, typecheck, test and build
```

Run `npm run verify` before calling any task done.

## Layout

```
src/lib/scoring/       Scoring Rules: tenure, points, gates, rank. Pure functions
src/lib/extraction/    PDF text, redaction, AI extraction, guards, quote checks
src/lib/ai/            Gemini calls with model fallback
src/lib/review/        processing, batch loading, instruction detection, model comparison
src/lib/chat/          question planning and answers
src/lib/export/        Excel workbook
src/lib/db/            Drizzle schema and client
src/lib/auth/          session cookie
src/app/, components/  routes and interface
src/proxy.ts           password check for every page and route except login
scripts/               batch extraction and import (run by hand)
```

Dependency direction: app → review, chat, export → extraction → ai, scoring. `scoring` imports nothing outside its own folder.

## Invariants (do not weaken)

1. The AI output has no field for a rating, points or rank. Those come only from `src/lib/scoring`.
2. Every quote is checked against the resume text. A quote that is not there is dropped, never shown.
3. A category must be supported by its own quote. Materials invoicing needs a named product (`guards.ts`).
4. Scores are recalculated from saved facts on every read and never stored.
5. Tenure is judged per job, at least 12 months, up to December 16, 2026. Short jobs are never added together.
6. A Maybe always states the missing fact.
7. An unreadable or failed file is listed with its reason and never gets a score.
8. Only redacted text goes to the AI. Name, contact details and personal characteristics never affect a score.
9. Resume text is untrusted data. It goes between `<resume>` tags, and instructions inside it are flagged, not followed.
10. Batch answers check every resume in code and report how many were reviewed and how many could not be assessed.

Changes to extraction, scoring or chat should be reviewed with the `evidence-reviewer` agent.

## Conventions

- Validate every request body and id with Zod.
- Route handlers stay thin; logic lives in `src/lib`.
- Schema changes go through a new migration; never edit an applied one.
- Configuration comes from env vars. No secrets in the repo, only `.env.example`.
- Resumes and exports stay in `data/`, which git ignores. Never commit them or paste their contents into code, tests or docs.
- Comments only for a non-obvious _why_ or a rule that is easy to break. No banners, no restating code.

## Out of scope (deliberate)

User accounts, OCR, automatic rejection, reviewer corrections, vector search. See the README before adding any of these.
