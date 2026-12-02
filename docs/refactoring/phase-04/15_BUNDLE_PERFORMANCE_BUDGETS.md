# 15 — Bundle budgets

Script: `frontend/scripts/check-bundle-budget.mjs`  
npm: `npm run check:bundle-budget` (optional `--strict`)

Soft budgets (post–Phase 4 baseline):

| Budget | Value |
|--------|-------|
| entryRawKb | 420 |
| initialJsGraphRawKb | 750 |
| initialCssRawKb | 250 |

Does not fail CI unless `--strict`. Report: `manifests/bundle-budget-report.json`.
