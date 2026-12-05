# 03 — Names and Relationship Validation

No student, supervisor or university name was edited in any database. All corrections below are display/mapping fixes.

| ID | Where | Defect | Fix | Evidence |
|---|---|---|---|---|
| D-07 | Evaluation page → supervisor groups (`fieldTraining.supervisorReports.service.js`) | Groups were labelled from the legacy `academic_supervisor_name` column only, so assignments made through `field_training_academic_supervisor_assignments` showed no supervisor | Falls back to `loadAssignmentsByApplicationIds()` → assigned supervisor's name | `probe-after3.json` → `supervisorGroups_O2`: «مراجع أكاديمي أ» / «مراجع أكاديمي ب» |
| D-08 | Official evaluation reports list (`fieldTrainingEvaluation.service.js#listFinalReports`) | "Academic supervisor" column empty for assignment-based supervisors | Same fallback for rows without a stored name | `probe-after3.json` → `evaluationSupervisorNames` (A1: 3 rows, A2: 2, B: 2 — all named) |
| D-02 | Supervisor groups on multi-university opportunity | Groups could include students of another university | `studentUniversityWhere()` limits to the reviewer's university (skipped for super admin / instructor) | B sees only «طالب اصطناعي ب», «طالبة اصطناعية ب٢» on O2 |
| D-10 | Student report specialties list | Separator rendered as mojibake `ØŒ ` | Locale-aware separator (`، ` / `, `) | `after-ar-1440/ft-student-report.png` |
| — | Opportunity cards / detail, hub | Training-track name always Arabic | Uses `name_en` in English, `name_ar` in Arabic (falls back to the other) | `after-en-1440/ft-hub.png` |

## Relationship checks performed (all pass after fixes)

- Student → university: every row shown to reviewer A/B belongs to that reviewer's university (account-switch test, 0 of 15 samples leaked A data into B — `screenshots/account-switch/result.json`).
- Application → opportunity → supervisor: each evaluation/supervisor-group row maps to the assigned reviewer.
- Unassigned application of the same university (`a3o1`) → `403` on student report (`ft-student-report-forbidden`).
- Unknown values are shown as «غير متوفر» / "Not available", never as fabricated zeros.
