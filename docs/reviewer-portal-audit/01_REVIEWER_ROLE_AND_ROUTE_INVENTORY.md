# 01 — Reviewer Role and Route Inventory

Environment: isolated stack only — embedded PostgreSQL 16 (`127.0.0.1:55432/eprojecto_phase8b_test`, guarded by `qa/phase-08b/scripts/phase8bGuard.cjs`), API `127.0.0.1:4008`, Vite `127.0.0.1:5173`. Synthetic data seeded by `qa/reviewer-audit/seed-reviewer-audit.cjs` (manifest: `qa/reviewer-audit/state/reviewer-seed-manifest.json`). No production database was used for any audit or test step.

## Synthetic actors

| Actor | University | Assigned applications |
|---|---|---|
| Reviewer A1 `reviewer.a@synth-uni-a.test` | Synthetic University A | 3 (2 on O1, 1 on O2) |
| Reviewer A2 `reviewer.a2@synth-uni-a.test` | Synthetic University A | 2 (O1) |
| Reviewer B `reviewer.b@synth-uni-b.test` | Synthetic University B | 2 (O2) |
| Reviewer without university `reviewer.nouni@phase8b.test` | none | — (login rejected `401 PORTAL_REQUIRED`) |

O1 = opportunity owned by University A. O2 = multi-university opportunity (`university_id` null, eligible for A and B).

## How reviewer access is enforced

- Shell: `/reviewer/*` → `ReviewerLayout` → `RoleBasedRoute([reviewer])` → `RoleShellPermissionOutlet` (UI permission map in `frontend/src/utils/rolePermissions.js`).
- API: `/api/v1/academic/field-training/*` (read-only report API). University comes from `reviewer_university_assignments`; reviewer-only users are further limited to applications assigned to them (`fieldTraining.supervisorScope.js`).
- Global write guard: `enforceReviewerReadOnly` (`backend/src/middlewares/permission.middleware.js`) runs inside `authMiddleware` and rejects all non-GET requests from reviewers except a narrow self-service allowlist (see 06).

## Route inventory (after remediation)

| Route | Page | API | Notes |
|---|---|---|---|
| `/reviewer/dashboard` | `ReviewerDashboardPage` | `GET /academic/field-training/dashboard`, `GET /notifications/unread-count` | Rebuilt cards (D-18) |
| `/reviewer/university-reports` | `UniversityReportsPage` | `GET /reports/universities` | Counters relabelled, search wired (D-19) |
| `/reviewer/certificates` | `CertificatesReviewPage` | `GET /certificates` | Empty for reviewers — owner decision (O-01) |
| `/reviewer/field-training/reports` | Hub | dashboard + opportunities | |
| `/reviewer/field-training/reports/students` | Applications report | `GET /academic/field-training/students` | |
| `/reviewer/field-training/reports/university` | University report | `GET /academic/field-training/reports/university` | |
| `/reviewer/field-training/reports/evaluations` | Official evaluation reports | `GET /academic/field-training/evaluation-reports` | ZIP blocked by read-only guard |
| `/reviewer/field-training/reports/student/:applicationId` | Student report | `GET /academic/field-training/reports/students/:id` | Crashed before (D-09) |
| `/reviewer/field-training/opportunities` | **New route** (existing shared page) | `GET /academic/field-training/opportunities` | Previously linked out to `/academic/*` admin shell (D-16) |
| `/reviewer/field-training/opportunities/:id` | **New route** (existing shared page) | `GET /academic/field-training/opportunities/:id` | |
| `/reviewer/user-guide/*` | User guide | `/help/*` | |
| `/reviewer/notifications`, `/reviewer/notification-settings` | Notifications | `/notifications/*` | |
| `/reviewer/security` | Sessions & MFA | `/auth/sessions*`, `/auth/mfa/*` | |
| `/reviewer/enrollment-requests` | Removed → redirects to dashboard | (`GET /enrollments/pending` returned 403 for reviewers) | D-20 |
| `/academic/field-training/*` | Same shared pages inside `AdminLayout` | academic API | Still reachable for old links; now namespace-gated |

No new permissions were introduced. The two new reviewer routes reuse the existing `canViewUniversityReports` rule (`/^\/reviewer\/field-training(\/|$)/`) and the existing academic API.
