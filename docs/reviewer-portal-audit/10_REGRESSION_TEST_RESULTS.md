# 10 — Regression Test Results

All runs on the isolated environment. Nothing below was marked as passing without being executed.

## New / extended tests

| File | Cases | Result |
|---|---|---|
| `backend/tests/permissionCatalog.test.js` (extended) | +13: 7 allowed self-service writes, 6 still-blocked writes (ZIP, generate, traversal, DELETE, admin route, suffix) | pass |
| `backend/tests/reviewerPortal.reportAccuracy.unit.test.js` (new, registered in `test:unit`) | 5: per-opportunity expected tasks, ≤100% cap, null when nothing expected, summary uses supplied rate, unknown stays null | pass |

## Suites

| Suite | Command | Result |
|---|---|---|
| Backend unit | `cd backend && npm run test:unit` | 1421 tests: **1417 pass, 1 fail, 3 skipped**. The failure is `rejects login without portalType (BUG-013)` in `institutionPortal.unit.test.js` — pre-existing, `auth.validation` not modified (O-03) |
| Frontend unit | `cd frontend && npm run test:unit` | **252 / 252 pass** |
| Production build | `cd frontend && npm run build` | **success** |
| Bundle budget | `npm run check:bundle-budget` | **within soft budgets** |
| Asset budget | `npm run check:asset-budget` | fails — 7 pre-existing homepage raster issues (O-04) |

## Integration (isolated API, synthetic data)

`node qa/reviewer-audit/probe-reviewer-api.cjs after3` → `qa/reviewer-audit/state/probe-after3.json`: scoped counts for A1/A2/B match seed ground truth (see 02); self-service writes 200; business writes, ZIP, generate, users list 403; no-university reviewer 401.

## Browser (Puppeteer, real Vite app → isolated API)

| Run | Result |
|---|---|
| `walkthrough.cjs after-ar-1440` / `after-en-1440` (18 routes) | 0 raw findings, 0 overflow, 0 duplicate app requests, only app failure = expected 403 for unassigned student |
| AR 375/430/768/1024/1920 and EN 375 (9 routes each) | 0 findings, 0 overflow, 0 app failures |
| `account-switch.cjs` (A1 → UI logout → B) | token cleared, 0/15 samples with A data |
