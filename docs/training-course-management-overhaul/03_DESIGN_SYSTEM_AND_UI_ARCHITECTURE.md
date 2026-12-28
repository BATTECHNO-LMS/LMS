# 03 — Design System and UI Architecture

Identity: existing EPROJECTO navy `#132d4a`, ivory surfaces, champagne gold `#c9a227`.

Reusable pieces live in `frontend/src/features/training/courseManagement/`:

- `courseManagement.css` — header, grouped navigation, metric cards, tables, drawers, capacity bars, mobile section select
- `CourseDrawer.jsx` — side drawer with Escape close
- `courseManagementLabels.js` — Arabic/English status, action, and search-type labels
- `courseManagementApi.js` — overview, search, activity, roster, profile, cohort, bulk enroll, transfer, cancel, sessions

Admin course detail is the management center. List/create/edit pages reuse the same compact chrome. Trainer and trainee pages reuse `courseLabel` for enum presentation.

Mobile: grouped tabs collapse to a single section selector at `max-width: 768px`. Tables become stacked cards.
