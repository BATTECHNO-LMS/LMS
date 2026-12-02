# 18 — Original versus refactored application (Phase 8A)

## Bundle / asset sizes

### Historical (reported in prior phases; not re-built from a frozen pre-refactor workspace in 8A)

| Metric | Historical original | Historical optimized (prior phase reports) |
|--------|---------------------|--------------------------------------------|
| Entry JavaScript | 555.11 KB | 267.55 KB |
| Initial JavaScript graph | ~878 KB | ~547 KB |
| Global CSS | 432.94 KB | 225.52 KB |
| Landing SVG assets | ~543 KB | ~327 KB |

**Exact pre-refactoring browser timings were not reproduced** in a separate isolated temporary workspace during Phase 8A (no frozen checkout of the pre-Phase-0 tree was available without altering the active dirty working tree). Historical figures are cited only; **missing baseline timings are not fabricated.**

### Current candidate (Phase 8A measured on HEAD+dirty)

| Metric | Value | Source |
|--------|-------|--------|
| Entry JS (budget tool) | 287.46 / 83.66 kB (raw/gzip approx per tool) | `check:bundle-budget` |
| Initial JS graph | **547.60 / 167.51 kB** | same |
| Initial CSS | **225.52 kB** | same |
| Entry chunk measure script | 280.72 / 81.69 KB | `measure:initial-js` |
| Initial JS graph measure | **534.76 KB raw / 163.59 KB gzip** (5 files) | same |
| Initial CSS measure | 220.24 / 35.94 KB | same |
| Landing illustrations total | **327.3 KB** | `check:asset-budget` |
| Soft budgets | PASS | issues: [] |

## Runtime (lab, mock API) — current only

See `15_REACT_PROFILER_AND_BROWSER_PERFORMANCE.md`. No paired original LCP/CLS numbers.

## Service extraction differential

Checksums vs Phase 5B rollback snapshots (`manifests/service-differential-checksums.json`):

| Facade | Current bytes | Snapshot bytes | Identical |
|--------|---------------|----------------|-----------|
| fieldTrainingEvaluation.service.js | 90378 | 136001 | **false** (expected: body extracted to helpers) |
| trainingPrograms.service.js | 64673 | 87426 | false |
| fieldTraining.service.js | 35655 | 79231 | false |

**Moved function bodies alone are not treated as behavioral equivalence.** Equivalence evidence is the isolated unit suites (scoring, task progress, evaluation payload, authorization, recorded lectures, completion letters) — all green under isolation.
