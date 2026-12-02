# 02 — Isolation proof (Phase 8A)

Reused Phase 5 harness: `backend/tests/helpers/preloadIsolatedEnv.js` → `isolatedEnv.js`.

| Check | Result |
|-------|--------|
| Neon URL rejected without contact | PASS |
| Synthetic loopback DATABASE_URL accepted | PASS |
| dotenv / backend/.env skipped | PASS |
| Network guard blocks Neon TCP (`EPROJECTO_ISOLATION_BLOCKED`) | PASS |
| Browser smoke aborts eprojecto.com / neon.tech | PASS (blocked=0 means none attempted successfully; guard aborted) |
| Production mail / notifications | Not invoked (unit stubs / mock API) |

Negative-control file: `backend/tests/isolatedEnv.negativeControl.unit.test.js` — **4/4 PASS**.
