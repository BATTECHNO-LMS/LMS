# 11 — Final performance benchmarks

## Laboratory (this candidate)

| Metric | Student dashboard (lab) |
|--------|-------------------------|
| Median CLS | 0.115 (improved from 0.209) |
| Median LCP | ~0.9–2.2 s depending on cold/warm sample set |
| Median API count | 29 |
| Method | Puppeteer + PerformanceObserver + mock API |

## Not claimed

- Production Neon performance
- Phase 8A numbers reused as 8B-R results (not done)
- Field INP
- Full React Profiler commit flamegraphs on a profiling build (outstanding)

## Backend local

Embedded PG + Express used for functional suites; dedicated P50/P95/event-loop/RSS throughput harness was not re-run as a separate Phase 8B-R numeric package beyond Phase 8B baseline continuity.

**Keep mock lab metrics separate from any future real-DB browser HAR.**
