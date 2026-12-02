# 08 — CLS remasurement (P8A-CLS-001)

## Before

Phase 8A/8B laboratory median CLS ≈ **0.209** (n=5), student dashboard Arabic desktop.

## Fixes applied

1. Skeleton space reservation (`StudentDashboardSkeleton` + SCSS)
2. Align skeleton/page classnames (`student-dash` on loading shell)
3. Page `min-height: 100vh` so `app-footer` starts at/below fold
4. Reserved min-heights for profile header and KPI grid

## Remeasure (`manifests/cls-remeasure.json`)

| Metric | Value |
|--------|-------|
| Method | Buffered PerformanceObserver; mock API; preview build |
| Samples (desktop AR) | 5 |
| Median CLS (final candidate build) | **0.115** (improved from 0.209) |
| Target | ≤ 0.1 |
| Pass target | **NO** |
| Primary prior source | `FOOTER.app-footer` (mitigated) |
| Remaining | ~0.115 anonymous hydrate shifts |
| Variants | EN LTR + mobile AR screenshots under `manifests/` |

Progression this phase: 0.209 → 0.144 → **0.115**. Still above laboratory target.

**P8A-CLS-001: IMPROVED / OPEN** — not FIXED until median ≤ 0.1.
