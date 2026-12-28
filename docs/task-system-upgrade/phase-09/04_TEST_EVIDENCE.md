# Phase 09 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts. No production writes. No fabricated dashboard values.

## Dependency re-check

- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/fieldTraining.learningPath.unit.test.js` — 7/7
- `tests/fieldTraining.rubric.unit.test.js` — 5/5
- `tests/fieldTraining.competency.unit.test.js` — 7/7
- `tests/fieldTraining.policy.fixedComponents.characterization.unit.test.js` — 1/1
- `tests/baselineManifest.test.js` — 21/21
- `tests/auditRegistry.unit.test.js` — 6/6

Combined with Phase 09 unit tests: 68/68.

## Unit

- `tests/fieldTraining.analytics.unit.test.js` — 7/7

Covered metric definitions and denominators, unique students versus assignment instances, pass/fail/overdue/resubmission math, null averages on empty denominators, optional-task exclusion from mandatory warnings, explainable triggers without automatic penalty, date-range retention of unsubmitted in-range due dates, and aggregation of 100 / 1,000 / 5,000 synthetic students.

Measured in-memory aggregation:

- 100 students / 200 instances: 3 ms
- 1,000 students / 2,000 instances: 6 ms
- 5,000 students / 10,000 instances: 24 ms

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.analytics.integration.test.js` — 1/1

Covered authorized live metrics, optional overdue exclusion, explainable overdue warnings, intervention history, notification deduplication, student denial, other-university isolation for the CS student, academic read access, academic write denial, and instructor/admin report consistency.

## Live local verification

Database: `lms_v1_spec_tasks`

Instructor analytics for opportunity `fb3849d0-69a8-4d27-9cf6-739552ffec7b`:

- Unique students: 7
- Assignment instances: 91
- Mandatory assignments: 26
- Optional assignments: 65
- Submitted: 17
- Awaiting grading: 8
- Passed: 9
- Failed: 0
- Overdue mandatory: 0
- Average task scores: 86
- Completion rate: 0.23
- Competency gaps: 4
- Query count: 13
- Server duration: 25–113 ms across repeated loads
- Round trip: 220 ms on the first measured request

Evaluating warnings created 5 authorized warnings. A progress-gap warning listed the completion rate, threshold, ignored optional instances, and supporting task records. Acknowledgement stored `ACKNOWLEDGED: QA support note`.

A repeated reminder request returned sent 0 and skipped 8.

Student access to the admin analytics API returned 403.

Arabic and English pages rendered. At a 300 px viewport the analytics root used a single-column grid and the document had no horizontal overflow.

## Screenshots

Screenshot capture failed because the Grok Build window was hidden or minimized.
