# 06 — Historical Grade Compatibility

## Findings

| Measure | Value |
|---|---|
| Field Training submissions | 1,165 |
| Graded submissions with `max_score` | 832, all with `max_score = 100` |
| Graded submissions without `max_score` | 1 |

The single affected submission has a score of 87 and was graded on 2026-12-21 for "TASK 01 — Professional CV Development". Its stored eligibility result records `APPROVED_WITHOUT_NUMERIC_GRADE` and a tasks component of 20/40, with overall status `INCOMPLETE`.

## Cause

The deployed review handler stored `max_score` only when the request supplied it. The deployed scoring rule normalized a score only when both the score and a positive maximum were present. Otherwise an accepted submission counted as full credit, which displayed as 100%.

Commit `53596a2` changed that rule to assume a maximum of 100, so the same record would have displayed 87%.

## Compatibility strategy

- Records stored without a maximum keep the historical interpretation. They are flagged `legacyMissingMaxScore` in the score breakdown.
- Every new numeric grade is written with an explicit maximum: the supplied maximum, then the task grade scale, then the stored maximum, then 100. Scores above the maximum are rejected with `SCORE_EXCEEDS_MAX`.
- Updating a legacy record without entering a new score does not attach a maximum.
- No stored grade, eligibility result, or official document is recalculated.

If the owner wants the affected submission reinterpreted as 87/100, that requires a separate explicit decision and a new grading action on that record.

## Field Training scoring

The approved model is unchanged: attendance 20, POST assessment 20, tasks 40, professional behavior 20. PRE remains diagnostic and training hours remain an independent requirement. Institutional courses keep their own assessment and completion policies.

## Tests

`backend/tests/fieldTraining.numericGradeMissingMax.unit.test.js`, `releaseSafety.unit.test.js`, and `fieldTraining.evaluationWorker.integration.test.js`.
