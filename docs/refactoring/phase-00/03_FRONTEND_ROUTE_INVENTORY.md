# 03 — Frontend route inventory

**Source of truth:** `frontend/src/app/router/index.jsx` + `lazyPages.js`.

Approximate **150+ Route elements** (admin FT nest is dense). Loading: **lazy unless noted**.

## Access scopes

| Scope | Guard | Layout |
|-------|-------|--------|
| Public | none | none or `AuthLayout` |
| Any auth | `ProtectedRoute` | — |
| Admin/super_admin | `RoleBasedRoute` `ADMIN_ROLE_SET` | `AdminLayout` → `BaseDashboardLayout` |
| trainer / trainee / instructor / student / reviewer | role sets | matching layouts (instructor/student/reviewer use `RoleShellPermissionOutlet`) |
| Super-admin extras | page wrappers | courses, analytics, FT admin |

## Public / auth (eager layout)

| Route | Component | Loading |
|-------|-----------|---------|
| `/` | `RootRedirect` → lazy `Home` | mixed |
| `/portals` | `PortalPickerPage` | eager |
| `/login` | redirect or picker | eager logic |
| `/login/{admin,student,instructor,trainer,trainee,reviewer}` | portal logins | lazy |
| `/register`, `/institutions/register` | register pages | lazy |
| `/verify-email`, `/forgot-password`, `/reset-password/*` | auth pages | lazy |
| `/verify/certificate/:code`, `/verify/report/:code` | public | lazy |
| `/privacy-policy`, `/account-deletion` | legal | lazy |
| `/internship-journey` | public journey | lazy |
| `*` | `ModulePlaceholderPage` | lazy |

## Protected highlights

- `/admin/*` — dashboard, users, universities, institutions, training-courses, FT tree, content-hub, analytics, audit-logs, settings, security, academic-style lists.
- `/student/*` — dashboard, academic courses, **field-training** + recorded lectures + self-evaluation.
- `/instructor/*` — academic + FT manage nest. `at-risk-students` is a **placeholder NotFound**.
- `/trainer`, `/trainee` — training programs.
- `/reviewer`, `/academic` — reports.
- `/external/field-training` — auth only (API gates).

## Issues (evidence)

| Finding | Evidence | Status |
|---------|----------|--------|
| `HomePage` lazy export unused | `lazyPages.js` vs `index.jsx` | LIKELY_UNUSED export |
| Notification send/deliveries/analytics lazy-load **same** `NotificationRulesPage.jsx` | `lazyPages.js` ~387–397 | DUPLICATED wiring |
| Unmounted QA/Risk/Integrity CRUD | prior CLN-001; still no routes in `index.jsx` | PARTIALLY_IMPLEMENTED product |
| Page barrels unused | grep no imports | LIKELY_UNUSED |

Hidden routes may still be bookmarked; do not delete path aliases without a deprecation notice.

**Mobile/desktop:** all SPA routes are responsive via SCSS; no separate mobile web app.

Styles: **global `app.scss` on every route**. Extra CSS only on Home and Internship Journey.
