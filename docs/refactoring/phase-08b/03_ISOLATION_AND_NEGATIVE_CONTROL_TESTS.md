# 03 — Isolation and negative controls

Phase 5 mock isolation (`EPROJECTO_ISOLATED_TEST`) remains intact and separate.

Phase 8B guard: `qa/phase-08b/scripts/phase8bGuard.cjs`.

| # | Control | Result |
|---|---------|--------|
| 1 | Missing integration mode | PASS reject |
| 2 | Missing ownership marker | PASS reject |
| 3 | Non-approved hostname | PASS reject |
| 4 | Wrong database name | PASS reject |
| 5 | Wrong port | PASS reject |
| 6 | Neon-shaped URL before DNS | PASS reject |
| 7 | Missing dotenv skip | PASS reject |
| 8 | ALLOW_NEON_TEST_DATABASE | PASS reject |
| + | Approved local shape | PASS accept |

Evidence: `manifests/negative-controls.txt` — **9/9 PASS**.
