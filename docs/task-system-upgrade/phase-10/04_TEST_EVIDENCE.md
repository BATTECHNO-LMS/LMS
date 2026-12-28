# Phase 10 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts. No production writes. No real academic project content.

## Dependency re-check

- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/fieldTraining.learningPath.unit.test.js` — 7/7
- `tests/fieldTraining.rubric.unit.test.js` — 5/5
- `tests/fieldTraining.competency.unit.test.js` — 7/7
- `tests/fieldTraining.policy.fixedComponents.characterization.unit.test.js` — 1/1
- `tests/fieldTraining.submissionConfig.unit.test.js` — 6/6
- `tests/baselineManifest.test.js` — 21/21
- `tests/auditRegistry.unit.test.js` — 6/6

## Unit

- `tests/fieldTraining.teamProject.unit.test.js` — 5/5

Covered owner-configurable weights, combined scoring, contribution assessment that records commit counts without using them as quality, membership snapshots, other-team isolation, milestone unlock order, and configurable roles that are not tied to one specialization.

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.teamProject.integration.test.js` — 1/1

Covered instructor project creation, multidisciplinary membership, configurable roles, milestones, team and individual tasks, publish, shared submission, duplicate 409, concurrent first-submit conflict, other-student denial, student workspace isolation, membership move with historical snapshot retention, independent evaluation combined score 85.4, publication through the existing review workflow, and academic reporting.

## Live local verification

Database: `lms_v1_spec_tasks`

A synthetic multidisciplinary project was executed through submission and evaluation:

- Team Cedar: CS Full-Stack Developer, Cybersecurity Engineer, AI Engineer
- Team Olive: IT QA Engineer, unmapped Backend Developer
- Shared architecture submission stored authorship, membership snapshot, repository reference, and attachment name
- Duplicate current submit returned 409
- Concurrent first submits produced one 200 and one 409
- Other-university student workspace returned 403
- CS student saw only Team Cedar
- IT student saw only Team Olive and no Cedar submissions or tasks
- AI student moved to Team Olive; the original Cedar snapshot still contains the AI member
- CS evaluation: team 80, individual average 89, combined 85.4, `commit_count_used_as_quality` false
- Linked `TEAM_ASSIGNMENT` submission for the CS student is `graded` with `manual_score` 85.4 / 100
- Analytics classified that instance as passed, optional, and not blocking completion
- Other Cedar members remained `submitted` until their own independent evaluations
- Academic reviewer report listed the project
- Other-university admin workspace returned 403

## Browser workflows

Verified without screenshots:

- Admin role catalog, project list, and workspace
- Instructor project workspace, composition, Kanban, submissions, membership history, and published 85.4 evaluation
- Student workspace isolation, membership snapshot, and published combined score
- Academic read-only report and workspace
- Arabic RTL after reload and English labels
- 390 px instructor workspace with single-column Kanban and no horizontal overflow

Arabic labels appeared as raw keys immediately after the language toggle until reload, matching earlier Field Training namespace timing.

## Screenshots

Screenshot capture failed because the Grok Build window was hidden or minimized.
