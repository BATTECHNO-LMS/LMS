# Complete Regression Results

All tests executed locally against isolated PostgreSQL (`lms_v1_spec_tasks_it`) or in-memory unit harnesses. No production Neon access.

| Suite | Command | Executed | Passed | Failed | Skipped |
|---|---|---:|---:|---:|---:|
| Backend Unit (`npm run test:unit`) | `npm run test:unit` (MFA unset) | 1,438 | 1,435 | 0 | 3 |
| Phase 13 Scoring Regression | `node --test tests/fieldTraining.numericGradeMissingMax.unit.test.js` | 3 | 3 | 0 | 0 |
| Frontend Unit (`npm run test:unit`) | `npm run test:unit` | 254 | 254 | 0 | 0 |
| Task-System PostgreSQL Integration (Phases 01–12) | `node --require ./tests/helpers/requireIntegrationDb.js --test --test-concurrency=1 tests/fieldTraining.*.integration.test.js` | 13 | 13 | 0 | 0 |
| **Total Automated Tests** | | **1,708** | **1,705** | **0** | **3** |
