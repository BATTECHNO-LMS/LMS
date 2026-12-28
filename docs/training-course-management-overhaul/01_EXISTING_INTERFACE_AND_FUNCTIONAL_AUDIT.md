# 01 — Existing Interface and Functional Audit

Date: 2026-12-26 (Asia/Amman)  
Scope: EPROJECTO V1 institution training courses in `D:\LMS` / `BATTECHNO-LMS/LMS`.  
Excluded: `D:\LMS\eprojecto-v2`.

## Method

- Source inventory of admin, trainer, and trainee course routes.
- Isolated local stack: API `127.0.0.1:4010` against disposable PostgreSQL `eprojecto_irl_local`; Vite `5174` with `VITE_API_BASE_URL=http://127.0.0.1:4010`.
- Synthetic institution accounts. No production database writes.

## Surfaces discovered

Admin:

- `/admin/training-courses`
- `/admin/training-courses/create`
- `/admin/training-courses/:programId/edit`
- `/admin/training-courses/:programId?tab=` with tabs: overview, cohorts, trainers, trainees, sessions, attendance, lectures, materials, tasks, pretest, posttest, evaluation, progress, finalization, activity, settings
- `/admin/training-courses/:programId/lectures/:lectureId`

Trainer:

- `/trainer/courses`
- `/trainer/courses/:programId` and `/:tab`
- `/trainer/courses/:programId/edit`
- `/trainer/courses/:programId/lectures/:lectureId`

Trainee:

- `/trainee/courses`
- `/trainee/courses/:programId` and `/:tab`
- `/trainee/courses/:programId/lectures/:lectureId`

## Pre-redesign problems confirmed

- Overview was a long vertical detail list with limited operational metrics.
- Creation forms for cohorts, trainees, materials, and tasks occupied the main page.
- Tables lacked search, pagination, and contextual actions.
- Raw English enums appeared in Arabic UI.
- Course tabs overflowed and were hard to scan.
- No course-level activity center.
- Lecture–session linking on the admin lectures tab received an empty sessions list.

## Working functionality preserved

Enrollment, trainer assignment, sessions, attendance, recorded lectures (YouTube workflow), materials, tasks, PRE/POST assessments, evaluation, progress recompute, completion, certificates, and reports already existed and were reused.

## Incomplete / remaining after this pass

See `18_FINAL_IMPLEMENTATION_REPORT.md` and `23_FINAL_RELEASE_STATUS.md`.
