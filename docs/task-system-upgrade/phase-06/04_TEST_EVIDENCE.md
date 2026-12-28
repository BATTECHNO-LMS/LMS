# Phase 06 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts. Simulated AI provider. No production writes. No live provider calls.

## Dependency re-check

- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/fieldTraining.taskLibrary.unit.test.js` — 2/2
- `tests/fieldTraining.submissionConfig.unit.test.js` — 6/6
- `tests/fieldTraining.learningPath.unit.test.js` — 7/7
- `tests/fieldTraining.rubric.unit.test.js` — 5/5
- `tests/fieldTraining.policy.fixedComponents.characterization.unit.test.js` — 1/1

## Unit

- `tests/fieldTraining.aiEvaluation.unit.test.js` — 7/7
- `tests/baselineManifest.test.js` — 21/21

Covered grading-mode compatibility, structured AI validation, malformed responses, prompt-injection detection, attempt limits, grade selection, optional-task state, and the simulated provider double.

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.aiEvaluation.integration.test.js` — 1/1
- `tests/fieldTraining.rubric.integration.test.js` — 1/1

Covered duplicate-job idempotency, unofficial proposed scores, provider failure, retry, malformed responses, attempt preservation, attempt limits, human publication, confidentiality, and optional-task behavior.

## Live local API and browser

Database: `lms_v1_spec_tasks`

Provider: simulated mock. Real provider testing was not performed.

- Hybrid task creation returned 201
- Student submission returned 200 with official score `null`
- Worker completed a simulated job with proposed score 80
- Student list kept official score empty and omitted confidential model answers
- Student admin evaluation endpoint returned 403
- Admin Arabic and English pages showed hybrid modes and assisted evaluation
- Student English and mobile views showed submitted state and resubmission availability

## Screenshots

Browser screenshot capture failed because the Grok Build window was hidden or minimized and the page could not paint a frame.
