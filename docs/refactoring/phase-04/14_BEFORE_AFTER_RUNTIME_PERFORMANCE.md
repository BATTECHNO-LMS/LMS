# 14 — Before / after

| Metric | Before (Phase 3) | After Phase 4 |
|--------|------------------|---------------|
| Entry raw/gzip (Vite) | 543.34 / 174.97 | **267.55 / 83.64** |
| Initial JS graph raw/gzip | ~866 / ~270 | **~547 / ~167** |
| Lucide initial | ~63 | **0** |
| Initial CSS | 225.52 / 36.80 | **225.52 / 36.80** |
| Cold/warm nav traces | NOT_MEASURED | NOT_MEASURED |
| Long tasks | NOT_MEASURED | NOT_MEASURED |

Measured improvement: **material reduction in boot JS parse/download**. Interaction latency traces deferred.
