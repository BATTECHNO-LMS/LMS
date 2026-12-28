# Phase 02 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts. No production writes.

## Unit

- `tests/fieldTraining.taskLibrary.unit.test.js` — 2/2
- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/baselineManifest.test.js` — 21/21

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.taskAssignment.integration.test.js` — 2/2
- `tests/fieldTraining.taskLibrary.integration.test.js` — 1/1

The library integration test covered:

- Template creation with attachment storage reference
- Search and pagination
- Apply to two opportunities
- Shared instruction path without a second `files` row
- Independent due dates
- Template update creating version 2 without changing the published instance, deadline, or grade
- Duplicate apply skip
- Curriculum creation and bulk preview
- Draft apply
- Student visibility of the original snapshot title
- Student denial of the admin library API
- PostgreSQL persistence of template rows and version snapshots

## Live local API and browser

Database: `lms_v1_spec_tasks`

- Admin library list returned configurable categories and pagination
- Browser library page rendered table actions, filters, opportunity picker, and bulk preview: 1 task, 0 duplicates, 2 estimated hours
- Draft apply created unpublished task `QA reusable professional task`
- Cyber student task list did not include the draft
- Template title update moved the library row to version 2; the opportunity instance remained version 1 with the original title
- Repeat preview reported 1 duplicate

## Screenshots

Browser screenshot capture failed because the Grok Build window was hidden or minimized and the page could not paint a frame. Desktop capture showed an unrelated foreground window, not the LMS library.
