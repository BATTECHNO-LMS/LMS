# 02 — Before / after metrics

Method: `cd frontend && npm run build` (Vite reporter) + `npm run measure:initial-js`.  
Cold vs warm build times not compared as performance wins.

## Route / auth chunks (Vite kB)

| Asset | Before | After | Δ raw |
|-------|--------|-------|-------|
| AdminFieldTrainingManagePage | 305.49 / 80.10 | **23.05 / 6.56** | **−282.44** |
| StudentFieldTrainingDetailPage | 85.61 / 20.34 | **42.72 / 10.57** | **−42.89** |
| ManageEvaluationTemplateTab | (bundled in manage) | 52.93 / 13.67 | split out |
| SessionManager | (in entry) | 3.75 / 1.69 | deferred |
| StepUpProvider | (in entry) | 2.13 / 1.27 | deferred |
| Entry `index-*.js` | 555.11 / 179.38 | **543.34 / 174.97** | **−11.77** |

## Initial transfer

| Metric | Before | After | Notes |
|--------|--------|-------|-------|
| Entry only | 555.11 / 179.38 | 543.34 / 174.97 | Not full cold JS |
| **Initial JS graph** (entry + modulepreload) | **877.97 / 274.37** | **~866.08 / ~269.98** | Lucide/i18n/query/router still preloaded |
| Initial CSS | 432.94 / 67.62 | 432.94 / 67.62 | unchanged |
| FS entry bytes | ~624–626 KB hist. | 626188 B | Vite reporter ≠ FS; both documented |

## Runtime

| Observation | Result |
|-------------|--------|
| Admin manage overview first paint JS | Much smaller parent chunk; overview eager |
| Tab switch | Extra dynamic import (Suspense fallback spinner) |
| Authenticated Profiler / INP | Not fully instrumented; isolated smoke confirms shells mount |

## Accounting

- Source files added: lazy barrels + isolated fixtures + measure script + unit test  
- Visual CSS bytes removed: **0**  
- Browser transfer on **manage overview** navigation: large reduction vs monolithic 305 KB chunk  
- Cold home/login graph: small entry reduction only (~12 KB Vite)
