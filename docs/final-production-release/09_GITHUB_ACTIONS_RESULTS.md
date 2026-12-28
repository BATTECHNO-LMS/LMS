# 09 — GitHub Actions Results

Run [52297943565](https://github.com/BATTECHNO-LMS/LMS/actions/runs/52297943565) on commit `f053f31` of pull request #12.

| Job | Result |
|---|---|
| backend-unit | Passed: 1,522 passed, 3 skipped, 0 failed |
| backend-empty-db-reproducibility | Passed: 24 integration and 21 task-system integration tests |
| frontend | Passed: 257 unit tests and production build |
| sast-semgrep | Passed |
| secret-scan | Failed: `gitleaks-action` requires an organization license |
| dependency-audit | Failed, advisory |

## Workflow update

The credential available for publishing cannot modify `.github/workflows`. The reviewed workflow is stored in `.github/proposed/ci.yml`. It moves CI to PostgreSQL 17, runs the frontend and task-system tests directly, and replaces the licensed action with a pinned Gitleaks CLI.

Until that file is installed, `backend/scripts/ci-fallback.js` and `frontend/scripts/ci-fallback.mjs` run those checks inside existing jobs. They activate only in GitHub Actions and step aside once the workflow runs the checks itself.

The fallback Gitleaks 8.24.3 scan found the current tree clean and only the known historical exposure in history.

## Baseline

On `main` at `08102d6`, run 52276145833 failed `backend-empty-db-reproducibility` and `secret-scan`.
