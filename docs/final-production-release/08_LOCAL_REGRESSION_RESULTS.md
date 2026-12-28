# 08 — Local Regression Results

Local results on Windows with Node 24. Remote results are in `09_GITHUB_ACTIONS_RESULTS.md`.

| Suite | Result |
|---|---|
| Backend unit | 1,522 passed, 3 skipped, 0 failed |
| Frontend unit | 257 passed, 0 failed |
| Frontend build | Succeeded |
| Backend integration, PostgreSQL 17.12 | 24 passed, 0 failed |
| Task-system integration, PostgreSQL 17.12 | 21 passed, 0 failed |
| Integration on PostgreSQL 16.16 | 23 and 21 passed, before the trainee certificate test was added |
| Integration on the reconciled production schema | 23 passed, before the trainee certificate test was added |
| Institution lifecycle | 32 passed |

## Added coverage

| Area | Test |
|---|---|
| Database guards, disabled simulation, provider availability, startup safety | `releaseSafety.unit.test.js` (15) |
| Evaluation worker | `fieldTraining.evaluationWorker.integration.test.js` (8) |
| Legacy grades | `fieldTraining.numericGradeMissingMax.unit.test.js` (4) |
| CMS, announcements, popups | `contentCms.integration.test.js` (3) |
| Admission and scheduling | `trainingAdmission.integration.test.js` (4) |
| Course management and cross-institution access | `trainingCourseManagement.integration.test.js` (8) |
| Scoped user listing | `users.scopedList.integration.test.js` (1) |
| English training interface | `frontend/tests/trainingUiTranslation.unit.test.js` |

## Updated integration tests

`fieldTraining.integration.test.js` now follows the approved completion rules: published assessments need a closing date, completion requires 140 recorded hours and a professional evaluation, and an expelled student's letter request is denied with `COMPLETION_LETTER_NOT_CURRENTLY_VALID`.

## Old and new application compatibility

Both `54db37d` and the release candidate were run against the reconciled production schema.

- Across eight roles, `54db37d` returned 21 server errors from popup, admission, and user-listing defects. The candidate fixed these.
- The candidate intentionally returns 403 for tenant administrators on admission administration and for trainees listing cohort enrollments.
- Field Training endpoints matched, and the candidate fixed cohort report and portfolio errors.
- All 428 GET routes of `54db37d` remain present. The mobile push API is unchanged.

## Other defects fixed

- `/api/v1/users` failed for scoped administrators because of a UUID comparison.
- Field Training cohort reports failed because of a shadowed variable.
- The Field Training portfolio queried nonexistent columns.
- The task administration page requested assessments from a non-API path.
