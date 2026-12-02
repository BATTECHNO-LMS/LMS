# Isolated backend test environment

## Problem

Clearing `DATABASE_URL` still allowed `dotenv` to reload Neon from `backend/.env`.

## Solution

1. `backend/src/config/env.js` — skip dotenv when `EPROJECTO_ISOLATED_TEST=1` or `BATTECHNO_SKIP_DOTENV=1` or `EPROJECTO_SKIP_DOTENV=1`.
2. `backend/tests/helpers/isolatedEnv.js` — synthetic env, Neon URL rejection, optional TCP guard, mock Prisma factory.
3. `backend/tests/helpers/preloadIsolatedEnv.js` — applied by `npm run test:unit` via `--require`.
4. Negative-control tests in `tests/isolatedEnv.negativeControl.unit.test.js`.

## Guarantees

| Control | Status |
|---------|--------|
| Production `.env` not loaded in unit tests | YES |
| Neon host strings rejected without connect | YES |
| Outbound Neon TCP blocked by guard | YES |
| Real Prisma I/O in mock factory | BLOCKED |
| Integration DB tests | Separate (`test:integration` + `requireIntegrationDb`) — **NOT run in Phase 5** |

## Activation in production

Isolation flags must never be set in production process env. Dotenv skip is test-only.