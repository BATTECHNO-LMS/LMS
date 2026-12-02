# 21 — Final test results

| Suite | Pass | Fail | Skip | Notes |
|-------|-----:|-----:|-----:|-------|
| Frontend unit | 252 | 0 | 0 | After CLS skeleton edit |
| Isolated backend unit | 1400 | 0 | 3 | Mock isolation preserved |
| Phase 8B negative controls | 9 | 0 | 0 | |
| Phase 8B Prisma integration-core | 11 | 0 | 0 | Real PG |
| HTTP auth/tenant E2E | 9 | 0 | 0 | Real Express+PG |
| HTTP MFA enroll E2E | 6 | 0 | 0 | Real Express+PG |
| Fresh migrate deploy | 68 migrations | 0 | — | |
| Flutter runtime | — | — | — | **NOT_TESTED** |
| Full FT lifecycle HTTP | — | — | — | **PARTIAL** |
| Real browser matrix | — | — | — | **PARTIAL** |

New regressions in unit suites: **none**.
