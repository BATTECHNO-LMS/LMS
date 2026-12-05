# 05 — Field Training Validation

## Scoring policy (not modified)

Approved policy: Attendance 20 / POST assessment 20 / Tasks 40 / Professional 20; PRE assessment is diagnostic only. The official result is read through `resolveFieldTrainingApprovedResults`. No scoring code, weights, grades or stored scores were changed.

Observation (not a defect of the reviewer portal): the synthetic seed uses policy `LEGACY_WEIGHTED_V1`, for which the integrity check reports `COMPONENT_OVER_MAX`. This is a property of the synthetic data and was left as is (O-07).

## Attendance and hours (not modified)

Historical attendance was not changed. Display-only checks:

- Attendance percentage is rendered from the stored 0–100 value with `%`; unknown values show "Not available" instead of 0.
- Student report sessions now show the localized date plus the session start time.
- Hours (required / completed / remaining / percentage) are rendered from the existing hours module; no calculation changes.

## Task progress

Task submission rate fixed (D-05, see 02). Regression tests: `backend/tests/reviewerPortal.reportAccuracy.unit.test.js`.

## Statuses

Every field-training enum shown to reviewers is now rendered through the `fieldTraining` namespace (`modes`, `applicationStatus`, `trainingStatus`, `eligibility`, `finalTaskStatus`, opportunity `status`) via the shared hook `pages/shared/fieldTrainingReports/ftReportLabels.js`. Unknown codes fall back to the raw code so data is never hidden.

## Recorded lectures

The progress roster now limits read-only viewers to their own university's students and their assigned applications (D-03). Reviewer B gets `403` on O1 (no access), as expected.
