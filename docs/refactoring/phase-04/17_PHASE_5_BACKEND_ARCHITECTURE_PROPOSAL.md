# 17 — Phase 5 proposal (do not execute)

## Focus

Split mega-services without behavior change; isolate heavy Node imports; fail-closed DB test harness.

## Priority modules

| File | Issue |
|------|-------|
| `fieldTrainingEvaluation.service.js` | ~3490 LOC |
| `trainingPrograms.service.js` | mega |
| `fieldTraining.service.js` | mega |
| `workflowService.js` | mega |
| users / auth / help services | large |

## Themes

- Extract scoring adapters (preserve 20/20/40/20)
- Lazy ExcelJS / Puppeteer (already partially lazy)
- Deduplicate validation/authz helpers carefully
- Isolated mocked repository tests (no Neon)
- No schema migrations in Phase 5

## Required harness

Synthetic fixtures + mocked Prisma; never load production `DATABASE_URL` via dotenv.
