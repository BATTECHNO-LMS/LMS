# 09 — Defect Remediation Register

Severity: Critical = student data exposure / portal unusable; High = wrong data or broken page; Medium = misleading display; Low = cosmetic / dead control.

## Fixed (22)

| ID | Sev | Area | Defect | Root cause | Fix (files) | Verified by |
|---|---|---|---|---|---|---|
| D-01 | Critical | Authz / data | Reviewer saw all university applications, not only assigned ones (A1: 7 instead of 3) | Academic report service scoped by university only | `fieldTrainingReport.service.js`, `fieldTrainingReport.repository.js`, `fieldTrainingGlobalReport.repository.js` | probe before/after |
| D-02 | High | Tenant | Supervisor groups on multi-university opportunity not limited to reviewer's university | No student-university filter | `fieldTraining.supervisorReports.service.js` | probe |
| D-03 | High | Tenant | Recorded-lecture progress roster listed all participants | No read-only scoping | `fieldTraining.recordedLectures.progressRoster.service.js` | probe |
| D-04 | High | Tenant / data | Evaluation "not generated" list scoped by opportunity owner (B: 0 rows; possible cross-university rows) | Wrong university key | `fieldTrainingEvaluation.service.js` | probe after3 |
| D-05 | High | Statistics | Task submission rate wrong (40% vs 75%/25%), could exceed 100% | Denominator `all tasks × all approved` | `fieldTrainingReport.aggregations.js`, `fieldTrainingReport.repository.js` | unit tests + probe |
| D-06 | Medium | Data | Students list returned 0 rows for reviewers | Post-filter compared mismatched ids | `fieldTrainingReport.service.js` | probe |
| D-07 | Medium | Names | Supervisor groups without supervisor name | Legacy column only | `fieldTraining.supervisorReports.service.js` | probe |
| D-08 | Medium | Names | Evaluation list "Academic supervisor" empty | Legacy column only | `fieldTrainingEvaluation.service.js` | probe after3 |
| D-09 | Critical | UI | Student report page crashed | `tab` state missing | `FieldTrainingStudentReportPage.jsx` | browser |
| D-10 | Medium | Localization | Mojibake list separator | Mis-encoded literal | same | browser |
| D-11 | Medium | Localization | Raw enums in student report | No label mapping | same | browser |
| D-12 | High | Localization | Raw i18n keys on reviewer FT pages | Lazy namespaces not awaited | `FieldTrainingReportsNsOutlet.jsx`, `router/index.jsx` | browser |
| D-13 | Medium | Tables | Raw enums in hub, filters, university report, opportunity pages | No label mapping | `ftReportLabels.js` + 5 pages | browser |
| D-14 | Medium | Localization | Arabic-only fallbacks / date range in English; locale-less dates | Hard-coded strings | `fieldTrainingUi.js`, evaluation/opportunity pages | browser |
| D-15 | Medium | Tables | Raw evaluation report status | Missing keys | `fieldTrainingEvaluation.json` (ar/en), evaluation page | browser |
| D-16 | Medium | Navigation | Reviewer opportunity links opened admin shell | Hard-coded `/academic/*` | `reportCapabilities.js`, new `ReviewerFieldTrainingOpportunitiesPage.jsx`, router | browser |
| D-17 | High | Authz / session | Reviewer heartbeat/navigation/onboarding/popup writes 403 → idle logout while active | Read-only guard had no self-service allowlist | `permission.middleware.js` | unit tests + probe + browser (0 failed) |
| D-18 | Medium | Statistics | Dashboard mislabelled counter, hard-coded "—" cards, missing key, UUID table | Placeholder implementation | `ReviewerDashboardPage.jsx`, `dashboard.json` (ar/en) | browser |
| D-19 | Low | Statistics / filters | University reports counters mislabelled; dead search & year | Placeholder implementation | `UniversityReportsPage.jsx` | browser |
| D-20 | Low | Navigation | "Enrollment requests" menu item for reviewers → 403 | Legacy page | `navigation.js`, router redirect, page removed | browser |
| D-21 | Low | Data | Evaluation page resolved university differently from other reports | Inconsistent resolver | `FieldTrainingEvaluationReportsPage.jsx` | code review |
| D-22 | Low | Visual | Opportunities card showed "students only" hint | Wrong hint key | `ReviewerDashboardPage.jsx` | browser |

## Open / not fixed (8)

| ID | Sev | Item | Reason |
|---|---|---|---|
| O-01 | Medium | Reviewer certificates page always empty | Needs a new reviewer visibility rule in `certificates.service.js` — owner decision; brief forbids adding permissions to surface data |
| O-02 | — (env) | `/popups/active`, `/announcements/active`, `/onboarding/active`, `/help/*` return 500 in the isolated DB | Isolated baseline marks migration `20260729120000_content_help_cms` applied without its columns; migrations not run per brief |
| O-03 | Low | Backend test `rejects login without portalType (BUG-013)` fails | Pre-existing; `auth.validation` untouched by this work |
| O-04 | Low | Asset budget fails on `src/assets/partners/_incoming/*` | Homepage assets, outside reviewer scope |
| O-05 | Low | Hub "Attendance / Hours / Progress / Assessments / Certificates report" cards all open the same university report with the same description | Distinct reports would be a new feature |
| O-06 | Low | Comprehensive student report shows backend Arabic `*LabelAr` dates in English UI | Needs API payload change |
| O-07 | — (data) | Synthetic `LEGACY_WEIGHTED_V1` integrity warning `COMPONENT_OVER_MAX` | Scoring policy must not be modified |
| O-08 | Low | Logout lands on `/portals` instead of reviewer login | Existing product behaviour, not a defect of data or security |
