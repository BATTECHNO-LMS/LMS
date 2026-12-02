# 17 — Final Phase 0 report

## Status: PARTIAL

Completed: repository map, routes, APIs, features, dependency graph, dead-code classification, duplication, complexity ranking, **current Vite bundle + CSS sizes**, SCSS ownership, backend static non-DB analysis, mobile compatibility map, technical debt, target architecture, roadmap, Phase 1 proposal.

Not completed (isolation): React Profiler, visual screenshot matrix, cold/warm route timings, backend RSS/event loop, authenticated 30s request traces, knip/madge, backend unit tests (dotenv/Neon risk).

## Repository inventory

| Directory | Files | Size | Purpose | Relevance | Status |
|-----------|------:|-----:|---------|-----------|--------|
| `frontend/` | 1025 | 8.1 MB | SPA | ACTIVE_RUNTIME | keep |
| `backend/` | 1060 | 44.9 MB | API | ACTIVE_RUNTIME | keep |
| `mobile/` | 248 | 2.5 MB | Flutter | ACTIVE_RUNTIME | keep |
| `docs/` | 75 | 0.5 MB | docs | DOCUMENTATION | keep |
| `qa/` | 13 | 0.06 MB | QA scripts | TEST_ONLY | keep |
| `qa-artifacts/` | 34 | 0.11 MB | traces | GENERATED | keep/gitignore |
| `docker-compose.yml` | — | — | prod compose | BUILD_REQUIRED | keep |
| root `BATTECHNO_*.md` / `EPROJECTO_*.md` | many | large | historical | DOCUMENTATION | archive later |
| `backend/.env` | 1 | — | secrets | PERSISTENT config | never commit |
| `storage/` | gitignored | — | uploads | PERSISTENT_USER_DATA | never treat as clutter |

**LOC (js/jsx/scss/css/json/prisma/dart, excluding node_modules/dist):** frontend ~147k, backend ~196k, mobile ~49k.

**Source files:** FE `src` js/jsx 795; BE `src` js 508; Dart 164.

## Complexity hotspots (top, by size)

1. `fieldTrainingEvaluation.service.js` 144 KB / 3490 LOC  
2. `trainingPrograms.service.js` 87 KB  
3. `fieldTraining.service.js` + `workflowService.js`  
4. `ManageEvaluationTemplateTab.jsx` 60 KB  
5. `AdminFieldTrainingPage.jsx` / Manage chunk 305 KB built  
6. `_field-training.scss` 199 KB  
7. `help.service.js`, `users.service.js`, `auth.service.js`  
8. `lazyPages.js` + `router/index.jsx`  
9. `StudentFieldTrainingDetailPage.jsx`  
10. Analytics excel/report templates  

Full top-30 lists are in the inventory script output captured 2026-11-29 (this report § complexity). Additional FE: NotificationRulesPage, AdminTrainingCourseDetail, TrainerCoursePage, FT tasks/applications, StudentDashboard.

## Root-cause matrix

| Cause | Evidence | Impact | Confidence | Priority |
|-------|----------|--------|------------|----------|
| Global CSS 433 KB | vite css + app.scss @use FT | HIGH | CONFIRMED | CRITICAL |
| Initial JS graph 878/274 | index.html modulepreload | HIGH | CONFIRMED | CRITICAL |
| Lucide 63 KB initial | manualChunks + preload | MED-HIGH | CONFIRMED | HIGH |
| FT Manage 305 KB | vite lazy chunk | MED | CONFIRMED | HIGH |
| Recharts 408 KB | lazy, analytics/FT charts | MED per route | CONFIRMED | MEDIUM |
| Framer-motion 128 KB | lazy landing/auth | MED public/auth | CONFIRMED | MEDIUM |
| Dashboard chrome queries | BaseDashboardLayout hosts | MED | STRONG_EVIDENCE | HIGH |
| Polling 7–60s | refetchInterval grep | MED | STRONG_EVIDENCE | MEDIUM |
| Eager ExcelJS | require at module top | LOW-MED | STRONG_EVIDENCE | MEDIUM |
| React rerenders | not profiled | ? | NOT_MEASURED | — |
| Neon latency | out of scope | — | — | excluded |
| SCSS as language | compiles to CSS; not the issue | NEGLIGIBLE | CONFIRMED | none |
| Dev HMR | not timed | ? | NOT_MEASURED | LOW |

## Next.js?

**KEEP_AND_INCREMENTALLY_MODERNIZE.** Bottlenecks are global CSS, icon/entry graph, mega-pages, and request chrome — all fixable incrementally. Mobile and 663 authenticated APIs make a rewrite high-risk with no measured blocker that Next.js uniquely solves.

## Safety checklist

- Application source modified: **NO**
- Files deleted: **NO**
- Dependencies modified: **NO**
- Database accessed: **NO**
- Production API/SSH: **NO**
- Git commits: **NO**
- Deploy: **NO**
- Vite `dist/` generated locally for measurement (gitignored)

## Deliverables

All files under `docs/refactoring/phase-00/` including `manifests/*.json|csv`.

## Next phase

**PHASE 1 — DEEP PROJECT CLEANUP** per `16_PHASE_1_SAFE_CLEANUP_PROPOSAL.md` (no runtime expectation).
