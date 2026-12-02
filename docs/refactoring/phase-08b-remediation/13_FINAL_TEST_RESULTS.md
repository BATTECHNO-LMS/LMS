# 13 — Final test results

Counts are separate suites (no double-counting across rows).

| Suite | Pass | Fail | Skip | Blocked | Notes |
|------|------|------|------|---------|-------|
| Frontend unit | 252 | 0 | 0 | 0 | `npm run test:unit` |
| Backend isolated unit | 1400 | 0 | 3 | 0 | mock isolation preserved |
| Real PG integration-core | 11 | 0 | 0 | 0 | disposable PG |
| Isolation negative controls | 9 | 0 | 0 | 0 | |
| Phase 8B-R core runner | 30 | 0 | 0 | 0 | SEC-AUTH + TENANT + FT core |
| FT lifecycle extended | 20 | 0 | 0 | 0 | |
| Upgrade-path | 10 | 0 | 0 | 0 | second DB |
| CLS remasure harness | n/a | n/a | n/a | 0 | median 0.115 vs target 0.1 |
| Flutter runtime | 0 | 0 | 0 | **ALL** | SDK/Android missing |
| Real browser UI E2E vs live API | 0 | 0 | 0 | **PARTIAL** | HTTP runners used instead |

Machine-readable: `manifests/phase8br-core-runner.json`, `phase8br-ft-lifecycle-extended.json`, `phase8br-upgrade-path.json`, `cls-remeasure.json`, `schema-map-evidence.json`.
