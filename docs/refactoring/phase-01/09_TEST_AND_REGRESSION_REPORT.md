# 09 — Test and regression report

## Isolation

- No Prisma queries, migrations, seeds, or Neon connections.
- Backend Vitest suites **skipped** — `backend/.env` may contain production `DATABASE_URL`; dotenv can reload it even if shell env is cleared.
- Frontend unit tests: local Vite/Vitest only.

## Results

| Suite | Result | Classification |
|-------|--------|----------------|
| `frontend` `vite build` | **PASS** (~20.5s warm) | — |
| Frontend unit tests | **235 pass / 1 fail** | see below |
| Backend `node --check` entry modules | **PASS** | — |
| Backend unit / integration | **SKIPPED** | ENVIRONMENT_BLOCKER (DB isolation) |
| Browser smoke (local preview) | **PARTIAL** — public shells only where attempted; authenticated routes **NOT_TESTED** | ENVIRONMENT_BLOCKER |
| Mobile API contract | Static: `/api/auth` dual paths unchanged | PASS (static) |

## Failures

| Test | Classification | Evidence |
|------|----------------|----------|
| `fieldTrainingEvaluation.ui.test.js` (ManageEvaluationTemplateTab file-input assertion) | **PRE_EXISTING_CONFIRMED** | Phase 1 did not modify ManageEvaluationTemplateTab or FT evaluation UI; failure reproduces independently of deleted barrels / resend / ignore hygiene |

## New Phase 1 regressions

**None identified.**
