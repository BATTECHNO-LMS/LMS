# Backend performance baseline (isolated)

**Node:** v24.16.0 · **OS:** win32 · **DB:** synthetic never-connect · **Evidence:** `manifests/backend-isolated-baseline.json`

| Metric | Value | Notes |
|--------|------:|-------|
| require env | ~7 ms | with skip-dotenv |
| require scoring | ~2.3 ms | pure |
| require policy | ~4 ms | |
| ExcelJS helper require | ~0.3 ms | no ExcelJS yet |
| ExcelJS first load | ~330 ms | deferred cost |
| ExcelJS cached | ~0.1 ms | |
| require app (cold) | ~5850 ms | includes route graph |
| require app (warm process) | ~1071 ms | second measurement |
| Idle RSS | ~125 MB | after app require |
| Idle heap used | ~58 MB | |
| Modules (with app) | ~1395 | |
| ExcelJS at boot | **false** | after Phase 5 |
| Puppeteer at boot | **false** | already lazy |

These are **not** production Neon latency measurements.