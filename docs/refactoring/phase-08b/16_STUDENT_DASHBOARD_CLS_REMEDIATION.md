# 16 — Student dashboard CLS (P8A-CLS-001)

## Before (Phase 8A lab)

Median CLS ≈ **0.209** (n=5) on student dashboard.

## Root cause investigation

Skeleton used a short 2×3 grid of 4.5rem blocks while the loaded dashboard injects profile header, KPI grid, and multi-section content → large layout shift on swap. Fonts/banners may contribute secondarily.

## Fix (issue P8A-CLS-001)

Files:
- `frontend/src/components/student/StudentDashboardSkeleton.jsx`
- `frontend/src/assets/styles/pages/_student.scss`

Reserved header + 4 metrics + two section placeholders with `min-height: 36rem` on skeleton shell. No features removed.

## After

Laboratory remeasure against production-like build + real/mock API: **PENDING** in this report (code landed; must re-run 5 samples). Target median CLS ≤ 0.1.
