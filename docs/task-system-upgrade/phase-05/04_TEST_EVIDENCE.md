# Phase 05 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts. No production writes.

## Dependency re-check

- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/fieldTraining.taskLibrary.unit.test.js` — 2/2
- `tests/fieldTraining.submissionConfig.unit.test.js` — 6/6
- `tests/fieldTraining.learningPath.unit.test.js` — 7/7

## Unit

- `tests/fieldTraining.rubric.unit.test.js` — 5/5
- `tests/baselineManifest.test.js` — 21/21
- `tests/fieldTraining.policy.fixedComponents.characterization.unit.test.js` — 1/1

Covered invalid weights, incomplete totals, deterministic normalization, custom task-scale normalization, out-of-range marks, and student-facing criteria omitting grader instructions. The approved 20/20/40/20 Field Training scoring formula remained unchanged.

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.rubric.integration.test.js` — 1/1

Covered:

- Invalid reusable rubric rejection
- Rubric creation and task attachment
- Private model answer and test case storage
- Student payload confidentiality
- Student seeing published criteria
- Unauthorized student access to the admin evaluation endpoint
- Draft persistence without an official score
- Publication writing normalized score `88`
- Historical rubric version isolation after a later template edit

## Live local API and browser

Database: `lms_v1_spec_tasks`

- Invalid weights returned 400
- Live publication wrote `manual_score = 86` and grade status `published`
- Republishing a historical rubric grade returned 409
- Student list omitted `LIVE_CONFIDENTIAL_MODEL_ANSWER` and `PRIVATE_GRADER_NOTE`
- Student evaluation and grading-workspace endpoints returned 403
- Cross-university admin evaluation access returned 403
- Admin Arabic page showed the complete rubric builder, publication controls, and protected materials
- Admin English grading workspace showed version, normalized score, draft, and publish actions
- Mobile 390px grading workspace and student criteria remained visible
- PostgreSQL stored the attached rubric, private model answer, published grade, and score 86

## Screenshots

Browser screenshot capture failed because the Grok Build window was hidden or minimized and the page could not paint a frame.
