# Scoring and Completion Policy Certification

## Canonical Field Training Formula Preserved

| Component | Maximum Score | Status |
|---|---:|---|
| Attendance | 20 | Preserved |
| POST Assessment | 20 | Preserved |
| Tasks | 40 | Preserved |
| Professional Behavior | 20 | Preserved |
| **Total** | **100** | **Preserved** |

- PRE assessment remains diagnostic only (`preAssessmentInScore: false`).
- Required training hours remain a separate completion gate (`hoursInScore: false`).
- Optional tasks never increase or decrease official grades and do not generate mandatory-completion warnings.
- Zero applicable mandatory tasks never award full task marks (`NO_APPLICABLE_MANDATORY_TASKS`).

## Phase 13 Scoring Defect Remediated

- **Defect**: `resolveTaskPercent` in `fieldTraining.qualification.js` treated a graded submission with `manual_score != null` and `max_score == null` as `APPROVED_WITHOUT_NUMERIC_GRADE` (100%), inflating a `8/100` grade on a legacy/partial submission to full credit; `FieldTrainingScoreBreakdown.jsx` also displayed `لا توجد` when `maxScore` was null.
- **Fix**: Updated `buildRequiredTaskRows`, `resolveTaskPercent`, and `computeTasksComponent` to fall back to `task.grade_scale || 100` when a numeric `manualScore` is present; updated `reviewSubmission` in `fieldTraining.service.js` to persist resolved `max_score`; updated `FieldTrainingScoreBreakdown.jsx` to display the score accurately.
- **Regression Coverage**: `backend/tests/fieldTraining.numericGradeMissingMax.unit.test.js` (3/3 PASS), alongside `fieldTraining.policy.unit.test.js`, `fieldTraining.officialResult.unit.test.js`, and `fieldTraining.qualification.tafila.unit.test.js`.
