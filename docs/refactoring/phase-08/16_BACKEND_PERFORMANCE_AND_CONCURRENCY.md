# 16 — Backend performance and concurrency (Phase 8A)

**Harness:** `backend/scripts/phase5b-runtime-benchmarks.js` + `phase6-isolated-concurrency.js`  
**Isolation:** synthetic `DATABASE_URL=127.0.0.1:1`, network guard, no Neon.  
**Artifacts:** `manifests/phase8a-runtime-benchmarks.json`, `manifests/phase8a-concurrency.json`  
**Caveat:** Mocked/in-process HTTP only. **Do not extrapolate to production capacity.** DB latency excluded.

## Startup / memory

| Metric | Value |
|--------|-------|
| Node | v24.16.0 (win32) |
| `require_env` | 19.19 ms |
| `require_scoring` | 9.69 ms |
| `require_evaluation_facade` | 287.82 ms |
| `require_trainingPrograms_facade` | 22.12 ms |
| `exceljs_first_load` | 241.30 ms |
| `exceljs_cached` | 0.03 ms |
| `require_app` | **922.71 ms** |
| Loaded modules | 1408 |
| Idle RSS / heap | **173.65 / 54.62 MB** |
| Active handles (approx) | 2 |

## Event loop (idle sample window ~58.5 ms)

| | ms |
|--|-----|
| p50 delay | 0.025 |
| p95 delay | 0.081 |
| max | 57.777 |

## In-process concurrency (health-style handler; DB excluded)

From runtime-benchmarks concurrency block:

| Concurrency | Requests | Errors | Elapsed (ms) | Throughput (rps) | P50 (ms) | P95 (ms) | P99 (ms) | RSS MB |
|-------------|----------|--------|--------------|------------------|----------|----------|----------|--------|
| 1 | 20 | 0 | 72.87 | **274.45** | 1.87 | 4.61 | 31.69 | 140.09 |
| 10 | 200 | 0 | 180.87 | **1105.76** | 6.94 | 25.82 | 45.54 | 149.20 |
| 25 | 500 | 0 | 178.76 | **2797.07** | 7.99 | 17.94 | 27.60 | 168.86 |
| 50 | 1000 | 0 | 218.75 | **4571.45** | 9.31 | 19.20 | 29.35 | 171.27 |

Phase 6 isolated concurrency script (separate process path):

| Concurrency | RPS | P50 | P95 | P99 | Errors |
|-------------|-----|-----|-----|-----|--------|
| 1 | 447.73 | 1.20 | 2.29 | 20.96 | 0 |
| 10 | 1685.94 | 5.37 | 7.95 | 17.79 | 0 |
| 25 | 2778.73 | 7.94 | 14.59 | 22.24 | 0 |
| 50 | 3967.28 | 10.09 | 19.75 | 48.82 | 0 |

## Excel synthetic generation

| | ms |
|--|-----|
| runs | 5 |
| first | 6.79 |
| median | **8.34** |
| p95 | 36.71 |

PDF generation: covered by completion-letter unit PDF identity test (~2.6 s for two letters under isolation); not a throughput bench. Document-generation concurrency beyond Excel synthetic: **not separately load-tested** at 50-way (Excel pool only).

## Serialization / CPU

Request path is in-process JSON responses without Prisma. CPU % sampling not attached on Windows harness → report RPS/latency/memory above as primary evidence.
