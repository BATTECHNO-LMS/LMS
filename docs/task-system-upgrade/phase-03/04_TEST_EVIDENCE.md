# Phase 03 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts. No production writes.

## Unit

- `tests/fieldTraining.submissionConfig.unit.test.js` — 6/6
- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/fieldTraining.taskLibrary.unit.test.js` — 2/2
- `tests/baselineManifest.test.js` — 21/21
- `tests/fieldTraining.taskSemantics.unit.test.js` — 10/10

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.submissionEngine.integration.test.js` — 1/1
- `tests/fieldTraining.taskAssignment.integration.test.js` — 2/2
- `tests/fieldTraining.taskLibrary.integration.test.js` — 1/1

The submission integration test covered:

- Typed document task creation
- Draft save
- Required PDF rejection
- Successful PDF submit and receipt
- Idempotent retry returning the same submission
- PostgreSQL persistence of receipt and attachment file name
- Unauthorized download by another student
- Owner download
- Accepted submission lock
- Unsafe GitHub URL rejection
- Executable upload rejection
- Legacy notes-only submission

## Live local API and browser

Database: `lms_v1_spec_tasks`

- Admin created a document assignment on the published synthetic opportunity
- Missing PDF returned 400
- Draft saved with `is_draft = true`
- Final submit persisted one `live-report.pdf` and receipt `FT-MXXGGBGA-AAJ6MY`
- Admin task form showed all assignment types and document requirements
- Grader review modal showed the receipt, file name, and written answer
- Student browser submitted the synthetic case study, received receipt `FT-MXXGIZUP-LH95C2`, and PostgreSQL stored the written answer
- Mobile viewport 390px still showed the submitted task, receipt, and file input

## Screenshots

Browser screenshot capture failed because the Grok Build window was hidden or minimized and the page could not paint a frame.
