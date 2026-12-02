# 19 — Browser and backend performance

## Keep separate

| Class | Source |
|-------|--------|
| Phase 8A mock-API lab LCP/CLS/HAR | `docs/refactoring/phase-08/manifests/` |
| Phase 8A/5B isolated backend benches (no DB) | phase-08 manifests |
| Phase 8B real PG | Integration latency not capacity-benchmarked |

Real-DB request P50/P95 under disposable PG: **NOT fully re-benched** as a capacity study (excluded from production claims). Auth HTTP round-trips locally succeeded in <1s class on this host.

Do not extrapolate to Neon.
