# 04 — Backend API inventory

**Counts:** 48 `*.routes.js` files, **663** explicit `router.*` registrations, plus nested FT evaluation/lecture mounts on multiple role prefixes.

**Version:** `API_VERSION` default `v1`. Auth is mounted twice:

- `/api/auth` — **required by Flutter** (`api_endpoints.dart`)
- `/api/v1/auth` — web may use either via `endpoints.js`

Do **not** remove `/api/auth`.

## Prefix map

See `backend/src/routes/index.js`. Major prefixes:

`/users`, `/roles`, `/universities`, `/organizations`, `/training`, `/kpi`, `/specialties`, `/tracks`, `/micro-credentials`, `/learning-outcomes`, `/cohorts`, `/student`, `/enrollments`, `/modules`, `/sessions`, `/attendance-records`, `/assessments`, `/rubrics`, `/submissions`, `/grades`, `/students`, `/certificates`, `/notifications`, `/analytics`, `/reports`, `/audit-logs`, `/activity`, `/dashboard`, `/settings`, `/admin/courses`, `/student/courses`, `/admin|academic|instructor|student|external/field-training`, `/mobile/push`, `/account`, `/files`, `/ai`, `/public`, `/help`, `/onboarding`, `/popups`, `/announcements`, `/admin/notification-*`.

Health: `GET /health` (no DB), `GET /health/ready` (DB — **not executed** in Phase 0).

## Consumers

| Area | Frontend | Mobile |
|------|----------|--------|
| Auth | yes | yes (`/api/auth`) |
| Student FT | yes | yes (subset) |
| Instructor/admin FT | yes | yes (subset) |
| Analytics/CMS/help | yes | no (web-only) |
| `/students` | endpoints exist; weak SPA usage (CLN-006) | possible |
| QA reviews / risk / integrity | unmounted SPA | **yes** |
| Push register | n/a | compile-gated |

## Duplicate / alias

- Dual auth prefix: **KEEP**
- FT evaluation routes mounted on admin + instructor + academic with shared controller
- Instructor FT controller reuses `adminFieldTraining.controller.js` in places — consolidation candidate, not unused

## Status

No unreachable controllers proven. Ops-only: `GET /ai/test`, storage health, `POST /admin/notifications/process-jobs`.
