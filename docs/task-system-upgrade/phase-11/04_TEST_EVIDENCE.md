# Phase 11 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts. No production writes. No external similarity service.

## Dependency re-check

- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/fieldTraining.teamProject.unit.test.js` — 5/5
- `tests/fieldTraining.policy.fixedComponents.characterization.unit.test.js` — 1/1
- `tests/baselineManifest.test.js` — 21/21
- `tests/auditRegistry.unit.test.js` — 6/6

## Unit

- `tests/fieldTraining.integrity.unit.test.js` — 3/3

Covered template and starter-code exclusion, declared AI use without automatic penalty, human-review status rules, confidential question stripping, and documented indicator limitations.

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.integrity.integration.test.js` — 1/1

Covered required declaration policy, two near-identical submissions that share a template, local analysis with `external_service_used` false, private declaration access, evidence save, premature confirmed-issue rejection, generated-question review before oral use, clarification request and student response, reviewer write denial on instructor routes, reviewed-with-no-issue closure, academic read access, audit events, and unchanged `manual_score`.

## Live local verification

Database: `lms_v1_spec_tasks`

A synthetic integrity case was executed on task `73eaad24-124f-46f7-b2d3-ca4e8da53750`:

- CS student declared AI assistance and submitted evidence
- Local similarity produced 1 peer report
- Generated questions stayed unusable until reviewed
- Other student case access returned 403
- Clarification was submitted and the case was reviewed with no issue
- Submission grade remained null
- Academic reviewer listed the case

## Browser workflows

Verified without screenshots:

- Admin policy form and case list
- Instructor case detail with declaration, evidence, indicators, and history
- Student declaration workspace and own case status
- Academic read-only case detail
- Arabic RTL and English labels
- 390 px instructor page with no horizontal overflow

## Indicator limitations

- Similarity is a local review indicator, not proof of misconduct
- Shared starter code, templates, instructions, reference material, and common programming patterns are excluded before scoring
- Team submissions can legitimately overlap
- Declared AI use is not an automatic penalty
- No external similarity service receives private student submissions
- Repository activity and similarity percentages never change grades by themselves
- Short submissions and boilerplate-heavy work can produce unstable percentages

## Screenshots

Screenshot capture failed because the Grok Build window was hidden or minimized.
