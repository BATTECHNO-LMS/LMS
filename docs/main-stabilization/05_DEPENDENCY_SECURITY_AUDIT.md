# 05 — Dependency security audit

Audit command used by CI: `npm audit --audit-level=high`. Moderate findings do not fail that command.

## Before remediation

Remote backend audit on 2026-12-09 reported 46 vulnerabilities, including 2 critical. Local audit on 2026-12-26 reported 46 backend vulnerabilities (2 critical, 29 high) and 21 frontend vulnerabilities (1 critical, 12 high). The advisory database had moved since the remote run; both results failed the high threshold.

Critical packages at the start of local investigation included `cross-spawn` and `websocket-driver` in the backend, and `vite` in the frontend.

## Changes applied

Backend:

- `npm audit fix` without `--force`
- `puppeteer` `^24.43.1` → `^25.19.0`
- `zod` `^3.24.1` → `^4.6.7`
- `bcrypt` `^5.1.1` → `^6.0.0`, because the `tar@^8.2.1` override broke `bcrypt@5.1.1` prebuilt install on Node 20
- overrides: `tar@^8.2.1`, `unzipper@^0.12.5`, `deepmerge-ts@^9.0.0`, `effect@3.22.6`
- `prisma` was left on 6.x. The audit fix path for Prisma was a major upgrade and was not forced.

Frontend:

- removed unused `xlsx@0.18.5` (no source import; audit reported no fix)
- `vite` `^5.4.21` → `^6.4.6`
- `react-router-dom` `^6.28.0` → `^7.18.8`, kept in runtime dependencies
- `zod` → `^4.6.7`
- non-breaking `npm audit fix`

`npm audit fix --force` was not used.

## After remediation

| Package set | `npm audit --audit-level=high` | Notes |
|---|---|---|
| backend | PASS (exit 0) | 2 moderate remain, both tied to `exceljs` → `uuid`. The suggested fix is a downgrade to `exceljs@3.4.0`, which was rejected. |
| frontend | PASS, `found 0 vulnerabilities` | |

## Remaining risk

- Backend moderate `uuid` advisory remains until `exceljs` publishes a compatible update.
- `puppeteer@25.19.0` declares Node `>=22.12.0`. CI still requests Node 20. Local unit and integration tests passed on Node 20.20.2, but PDF generation on Node 20 was not separately certified.
- Zod 4 rejects some non-RFC UUID strings that Zod 3 accepted. Tests that parse those schemas were updated. Callers that send non-RFC UUIDs will now receive validation errors.

## Regression checks after upgrades

- Backend unit: 1429 passed, 0 failed
- Backend integration: 8 passed, 0 failed
- Frontend unit: 252 passed, 0 failed
- Frontend production build: PASS
