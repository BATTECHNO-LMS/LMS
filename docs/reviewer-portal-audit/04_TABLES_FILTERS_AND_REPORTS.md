# 04 — Tables, Filters and Reports

## Tables inspected (19)

| Page | Tables | Defects found → fixed |
|---|---|---|
| Dashboard | Latest updates (1) | Header said "Request" but listed university rows with a raw UUID "reference" → now "Latest field training applications" (date, student, opportunity, localized training status, view) — D-18 |
| University reports | Universities (1) | — (counters above it fixed, D-19) |
| Certificates | Certificates (1) | Always empty for reviewers (O-01, owner decision) |
| FT hub | Recent applications (1) | Raw `approved` / `in_training` → localized — D-13 |
| Students report | Applications (1) | — (already localized) |
| University report | By specialty, Opportunities, Organizations, Risk, Recommendations, Students (6) | Students table: raw application/training/final-task/eligibility/letter statuses, attendance without `%` → localized — D-13 |
| Evaluation reports | Reports (1), Supervisor groups (1) | Raw report status (`not_generated`, `missing_file`, `fidelity_unverified`), locale-less dates, Arabic-only "not available" → localized — D-14, D-15; supervisor names — D-07/D-08 |
| Student report | Sessions, Tasks, Assessments, Activity (4) | Session date without start time, raw statuses — D-11 |
| Opportunity detail | University students (1) | Raw statuses, links to `/academic/*` — D-13, D-16 |
| Notifications | List (1) | — |

## Filters

- `FieldTrainingReportFilters`: application-status, training-status and eligibility options showed raw codes and the raw key `filters.allTrainingStatuses` (namespace not loaded) → localized options, namespace gated (D-12, D-13).
- `UniversityReportsPage`: search box and "Year" select were not wired to anything. Search now filters by university name; the year select was removed because the report has no year dimension (D-19).
- Evaluation page: university for reviewer/academic mode now resolved with `resolveAuthUniversityId` like every other report page (D-21).

## Report counters

- Dashboard: "Updated reports" counted university rows (always 1); "Alerts" and "Certificates" were hard-coded "—"; key `dashboard.reviewer.certificates` was missing. Now: available opportunities, applicants, in training (from the scoped FT dashboard) and unread alerts (shared notification-bell query, no extra request). "—" is shown only while data is unknown.
- University reports: "Published reports / Key metrics / Trends / Distribution" actually showed row count / enrolled students / recognition requests / certificates → relabelled to Cohorts, Enrolled students, Recognition requests, Certificates.

## Exports

PDF/Excel exports remain read-only GETs (unchanged). ZIP and "generate" remain blocked for reviewers (`403 REVIEWER_READ_ONLY`, verified in `probe-after3.json`).
