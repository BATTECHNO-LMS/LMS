# 11 — Final Reviewer Portal Report

Scope: EPROJECTO Reviewer (academic supervisor) portal, `/reviewer/*` plus the shared `/academic/field-training/*` pages reviewers can open. All work was done against the isolated local PostgreSQL environment with synthetic data. Details: 01–10.

## Summary counts

| Item | Count |
|---|---|
| Reviewer pages inspected | 16 distinct pages (18 routes incl. O1/O2 detail and legacy redirect) |
| Tables inspected | 19 |
| Total issues discovered | 30 (22 fixed, 8 open — see 09) |
| Critical issues discovered and corrected | 2 / 2 (D-01 supervisor scope exposure, D-09 student report crash) |
| Incorrect names corrected | 3 (supervisor names in groups and evaluation list, track name language) — display mapping only; no stored name edited |
| Incorrect data mappings corrected | 5 (D-01, D-04, D-06, D-07/D-08, D-21) |
| Incorrect statistics corrected | 4 (task submission rate, dashboard counters, university-report counters, applicant/opportunity counts via scoping) |
| Table defects corrected | 7 (dashboard latest, hub recent, university students, evaluation list, opportunity students, student report tables, supervisor groups) |
| Localization defects corrected | 7 (D-10, D-11, D-12, D-13, D-14, D-15, dashboard keys) |
| Visual / navigation defects corrected | 4 (D-09 crash, D-16 shell switch, D-20 dead menu item, D-22 hint) |
| Authorization defects corrected | 5 (D-01, D-02, D-03, D-04 tightened; D-17 self-service allowlist for own session/UI state only) |
| Performance improvements | 3 (one fewer dashboard request, 18 → 0 failed heartbeat requests per pass, DB-side scoping instead of post-filter) |
| Files modified | 29 modified/deleted + 4 new (backend 11, frontend 22) — plus QA scripts under `qa/reviewer-audit/` and these docs |

## Before / after

Student report — before: crash; after: renders with localized values.

| Before | After |
|---|---|
| ![before](screenshots/before-ar-1440/ft-student-report.png) | ![after](screenshots/after-ar-1440/ft-student-report.png) |

Opportunity detail — before: raw keys `opportunity.mode`, raw `onsite`, admin shell; after: reviewer shell, localized.

| Before | After |
|---|---|
| ![before](screenshots/before-ar-1440/academic-opportunity-o1.png) | ![after](screenshots/after-ar-1440/ft-opportunity-o1.png) |

Hub — before: raw `approved` / `in_training`, 7 applications for A1; after: localized, 3 assigned applications.

| Before | After |
|---|---|
| ![before](screenshots/before-ar-1440/ft-hub.png) | ![after](screenshots/after-ar-1440/ft-hub.png) |

English and mobile: `screenshots/after-en-1440/`, `screenshots/after-ar-375/` … `after-ar-1920/`, `screenshots/after-en-375/`. Account switch: `screenshots/account-switch/`.

## Browser verification

- 15-route Arabic pass before fixes: 5 raw-content findings, 1 page crash, 18 failed application requests.
- 18-route Arabic and English passes after fixes: 0 findings, 0 overflow, 0 duplicate application requests; the only failed request is the intended 403 for an unassigned student.
- Widths 375 / 430 / 768 / 1024 / 1440 / 1920: no horizontal overflow; RTL/LTR correct on every route.
- Account switch A1 → B in one browser: no A data shown to B.

## Tests and build

- Backend unit: 1421 tests — 1417 pass, 1 fail (pre-existing `BUG-013` login-schema test, unrelated file), 3 skipped.
- Frontend unit: 252 / 252 pass.
- Production build: success; bundle within soft budgets. Asset budget fails only on pre-existing homepage partner images.

## Remaining unresolved issues

O-01 reviewer certificates visibility (owner decision) · O-02 isolated-DB CMS schema gap (environment) · O-03 pre-existing BUG-013 test · O-04 homepage asset budget · O-05 hub report cards share one target · O-06 Arabic-only backend date labels in the comprehensive report · O-07 synthetic scoring-policy integrity warning (policy not modified) · O-08 logout destination.

## Constraints honoured

No production database access for audit or tests; no student names, grades, attendance or scoring policies changed; no records deleted; no migrations; no permissions added or weakened for business data; Flutter and unrelated portals untouched; no commit, push or deployment.

(Separately, earlier in this session and at the owner's explicit request, the production Aqaba supervisor account was created, 13 students were assigned to it and one test student was deleted. That work is not part of this audit.)

Production modified: NO.
Deployment performed: NO.
