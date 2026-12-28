# 17 — Browser E2E and Regression Results

## Local browser visits

Admin list, create, edit, overview, and all 16 tabs including settings were visited on the isolated stack. English list, create, overview, cohorts, trainers, trainees, sessions, attendance, and settings were recaptured after localization. Mobile 390px overview and trainees were recaptured. Nested lecture, material, and task manager copy remains partly Arabic.

Trainee list, overview, and tabs sessions/lectures/materials/tasks/assessments/progress were visited.

Trainer live login was not completed (no local trainer MFA secret).

## API / persistence

- Overview, roster, sessions, activity, search: 200 on local API
- Cohort capacity PATCH persisted
- Invalid token PATCH: 401

## Automated tests

- Frontend unit: 252 passed
- Frontend production build: succeeded after the localization follow-up
- Backend unit: 1430 passed, 3 skipped, 1 failed — `institutionPortal.unit.test.js` “rejects login without portalType (BUG-013)”. This test was not modified. The failure is a pre-existing schema expectation and is unrelated to the course-management files.

## Regression

Field Training recorded-lecture UI unit tests passed as part of the frontend suite. Full Field Training browser regression was not re-executed in this pass.

## 30-step mutation E2E

Not fully executed as a single scripted browser journey. Partial mutation evidence exists for cohort capacity, enrollment roster display, session listing, attendance records, and lecture listing.
