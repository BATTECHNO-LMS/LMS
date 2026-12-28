# Phase 04 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts. No production writes.

## Dependency re-check

- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/fieldTraining.taskLibrary.unit.test.js` — 2/2
- `tests/fieldTraining.submissionConfig.unit.test.js` — 6/6
- `tests/baselineManifest.test.js` — 21/21
- `tests/fieldTraining.taskSemantics.unit.test.js` — 10/10

## Unit

- `tests/fieldTraining.learningPath.unit.test.js` — 7/7

Covered:

- Legacy all-available behavior
- Sequential stage locking with parallel tasks in the same stage
- Multiple prerequisites and failed passing conditions
- Circular dependency rejection
- Unavailable specialization prerequisite rejection
- Authorized overrides
- Optional recommendations labeled optional
- Scheduled and instructor-release locking

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.learningPath.integration.test.js` — 1/1

Covered:

- Legacy tasks remain unlocked before publication
- Draft paths do not lock students
- Published sequential path blocks stage-two submit and draft with `TASK_PREREQUISITE_LOCKED`
- Stage-one submission unlocks stage two
- PostgreSQL persistence of the unlocked submission
- Override history
- Progression report assumptions
- Circular graph rejected on published save

## Live local API and browser

Database: `lms_v1_spec_tasks`

- Before publication, `QA phase 04 stage two` was unlocked
- After publication, cyber submit of stage two returned 403 `TASK_PREREQUISITE_LOCKED`
- Stage one then stage two submissions persisted with notes `stage one live` and `stage two live`
- Path row stored `published` / `SEQUENTIAL`, two stages, one prerequisite, and CREATE/PUBLISH history
- Existing graded tasks still displayed accepted scores
- Admin tasks page showed progression modes, stage presets, move controls, prerequisites, release, override, and report
- Report listed forecast assumptions, Cyber Student, and blocker counts
- AI student journey showed locked stage-two and optional tasks with exact prerequisite text, and recommended mandatory `QA phase 04 stage one`
- Cyber student journey at 390px still showed the learning path, optional recommendation label, and optional opportunities

## Screenshots

Browser screenshot capture failed because the Grok Build window was hidden or minimized and the page could not paint a frame.
