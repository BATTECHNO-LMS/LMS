# Phase 08 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts and synthetic skills. No production writes. No real academic skill ratings were created.

## Dependency re-check

- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/fieldTraining.taskLibrary.unit.test.js` — 2/2
- `tests/fieldTraining.submissionConfig.unit.test.js` — 6/6
- `tests/fieldTraining.learningPath.unit.test.js` — 7/7
- `tests/fieldTraining.rubric.unit.test.js` — 5/5
- `tests/fieldTraining.aiEvaluation.unit.test.js` — 7/7
- `tests/fieldTraining.codeAssessment.unit.test.js` — 8/8
- `tests/fieldTraining.policy.fixedComponents.characterization.unit.test.js` — 1/1
- `tests/baselineManifest.test.js` — 21/21
- `tests/auditRegistry.unit.test.js` — 6/6

## Unit

- `tests/fieldTraining.competency.unit.test.js` — 7/7

Covered not-assessed results without percentages, refusal to treat one passing task as proficient or advanced, independent-assessment requirements, duplicate-evidence prevention, unpublished and revoked evidence, optional-task separation, and minimum-result failure.

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.competency.integration.test.js` — 1/1

Covered skill creation, student denial of catalog writes, task mappings, unpublished rubric drafts, published rubric criterion evidence, competency calculation, duplicate submission prevention, regrading, revoked evidence, optional-task separation, historical snapshot reproducibility, tenant isolation, and student-only visibility.

Each displayed rating in the integration profile was traced to a published submission identifier.

## Live local verification

Database: `lms_v1_spec_tasks`

- Instructor skills page listed the synthetic QA skill and ran the competency report
- Instructor task page saved a published-task mapping and persisted it
- Student skills matrix showed Developing at 8% from the existing published Common CV Task result, with evidence count 1
- Optional-task scope remained Not assessed with no percentage
- Arabic and English labels, RTL, and mobile card layout were exercised
- Opportunity skills tab linked to the student matrix

The 8% figure is the existing published task result for that synthetic student. It was not invented by the competency service.
