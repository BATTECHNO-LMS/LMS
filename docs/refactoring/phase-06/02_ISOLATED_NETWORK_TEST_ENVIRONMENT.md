# Isolated network test environment

Reuses Phase 5:

- `backend/tests/helpers/isolatedEnv.js` + `preloadIsolatedEnv.js`
- Dotenv skip; Neon rejection; TCP guard
- Negative-control: PASS (re-run in Phase 6)

Frontend network tests are static/unit (no production API). Backend concurrency uses synthetic local HTTP only.
