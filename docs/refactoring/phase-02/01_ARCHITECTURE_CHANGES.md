# 01 — Architecture changes

## Admin Field Training Manage

- New barrel: `components/manage/lazyManageTabs.js`
- **Eager:** `ManageOverviewTab` (default tab)
- **Lazy:** all other manage tabs including `ManageEvaluationTemplateTab`, assessments, attendance, etc.
- `AdminFieldTrainingManagePage.jsx` wraps tab panel in `<Suspense>`
- URLs / `?tab=` query contract unchanged

## Student Field Training Detail

- New: `fieldTraining/components/lazyStudentFtTabs.js`
- **Eager:** `StudentOverviewTab`
- **Lazy:** sessions, attendance, tasks, assessments, eligibility, completion, recorded lectures, logbook, portfolio
- `StudentFieldTrainingDetailPage.jsx` Suspense around tab panel

## AuthProvider

- `SessionManager` and `StepUpProvider` loaded via `React.lazy` only when `user` is set
- Public routes no longer statically pull session/MFA step-up modules into the first evaluation of AuthContext

## Out of scope (unchanged)

- Mega backend services
- Global CSS / SCSS split (Phase 3)
- Lucide preload removal (Phase 4)
- React Query migration / request batching (Phase 6)
- Visual redesign
