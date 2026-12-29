---
name: scoring-rule
description: How to add or change a scoring criterion, gate or evidence check in this repo (AI schema, prompt, guard, scoring, export, chat, tests). Use when the Scoring Rules change or a rating is wrong.
---

# Changing a scoring rule

Decide first which layer is wrong. Open the candidate's evidence panel and compare it with the resume.

| Symptom | Layer |
| --- | --- |
| A duty is missing, or a quote is under the wrong category | Prompt in `src/lib/extraction/extract.ts` |
| The category claims more than the quoted words say | Guard in `src/lib/extraction/guards.ts` |
| Dates or tenure are wrong | `src/lib/extraction/dates.ts`, `src/lib/scoring/tenure.ts` |
| Facts are right but the points are wrong | `src/lib/scoring/score.ts` |
| Order or shared ranks are wrong | `src/lib/scoring/rank.ts` |

Prefer a guard to a longer prompt. A guard is testable and applies to saved results at once; a prompt change needs every resume extracted again, which uses the daily AI quota.

## Steps for a new criterion

1. **Test** – add cases to `src/lib/scoring/scoring.test.ts` from the rule's own examples, including Maybe, No and under 12 months.
2. **Facts** – add the duty kind to `src/lib/scoring/types.ts`. Facts describe what the resume says, never how good it is.
3. **Schema and prompt** – add the category to `src/lib/extraction/schema.ts` and define it in `extract.ts` with one counter-example.
4. **Mapping and guard** – map it in `to-facts.ts`. Add a guard if the category needs specific words in the quote.
5. **Scoring** – add a rule in `score.ts`. A Maybe must return the missing fact.
6. **Display** – update the ranking table, evidence panel, `src/lib/export/workbook.ts` and `src/lib/chat/batch-answer.ts`.
7. **README** – record any interpretation the rules left open.

## Checks before finishing

`npm run verify`, then run the `evidence-reviewer` agent.
