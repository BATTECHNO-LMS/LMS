# Scalability and Performance Benchmarks

## 1. Live Isolated API Latency (`lms_v1_spec_tasks`, 8 samples/endpoint)

Executed via `backend/scripts/phase13-perf-smoke.js` on `127.0.0.1:4000` (synthetic local cohort; not a concurrent-user capacity claim):

| Endpoint | Status | P50 (ms) | P95 (ms) | Max Payload (bytes) |
|---|---|---:|---:|---:|
| `GET /api/v1/student/field-training/:id/tasks` | 200 | 89 | 232 | 62,124 |
| `GET /api/v1/admin/field-training/task-analytics?page=1&page_size=25` | 200 | 38 | 89 | 20,352 |
| `GET /api/v1/student/field-training/team-projects/:id/workspace` | 200 | 23 | 86 | 10,074 |

## 2. Synthetic Engine Scalability Benchmark (100 to 10,000 Students)

Executed via `backend/scripts/phase13-scalability-bench.js` (Node `v24.21.0`, `analyticsEngine.aggregateMetrics` + `paginate`):

| Students | Assignment Instances | Generate (ms) | Aggregate (ms) | Paginate (ms) | Heap Delta (MB) | Completion Rate |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | 250 | 0.60 | 23.40 | 0.07 | 0.41 | 0.68 |
| 1,000 | 2,500 | 13.04 | 49.96 | 0.01 | 1.66 | 0.69 |
| 5,000 | 12,500 | 31.10 | 106.99 | 0.04 | 6.94 | 0.69 |
| 10,000 | 25,000 | 17.20 | 153.34 | 0.02 | 12.98 | 0.69 |

## Limitations

- Database-backed 10,000-student insertion and multi-node concurrent load testing were not executed on this local workstation.
