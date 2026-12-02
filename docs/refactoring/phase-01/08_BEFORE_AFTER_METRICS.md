# 08 — Before / after metrics

Comparable machine: local Windows; Vite build after Phase 0 already warm for “after”.

| Metric | Before (Phase 0 / pre-edit) | After Phase 1 | Difference |
|--------|----------------------------|---------------|------------|
| FE `src` js/jsx files | 795 | **790** | −5 |
| BE `src` js files | 508 | 508 | 0 |
| Repo files (excl node_modules/dist/coverage/.git) | 2580 | 2577* | ~−3 net (docs grew) |
| Source LOC (js/jsx/scss/css/dart/prisma) | 369329 | 369329† | ~0 (barrels were 1-liners; recount noise) |
| Entry JS raw/gzip | 555.23 / 179.36 KB | **555.11 / 179.38 KB** | ≈0 |
| Global CSS raw/gzip | 432.94 / 67.62 KB | **432.94 / 67.62 KB** | 0 |
| Initial JS graph | 878 / 274 KB | unchanged (same preload set) | 0 |
| `vite build` time | 38.26s (cold-ish Phase 0) | **20.49s** (warm) | **not comparable** |
| Frontend dist size | (Phase 0 not recorded as bytes) | 6.09 MB / 380 files | — |
| Runtime improvement | — | **none measured** | expected |

\* Includes new Phase 0/1 markdown under `docs/refactoring/`.  
† Line-count of deleted barrels is trivial (~5 lines).

## Accounting (separate categories)

| Category | Count / size |
|----------|----------------|
| Source files deleted | **5** |
| Unused exports removed | **1** (`HomePage`) |
| Unused imports removed | 0 beyond deleted files |
| Duplicate assets removed | **0** |
| Unused dependencies removed | **1** (`resend`) |
| Generated artifacts deleted | **0** (ignore rules only) |
| Documentation moved | **0** |
| Stale scripts fixed | **0** needed |
| Watcher exclusions added | **yes** |
| Browser transfer bytes removed | **~0** |
