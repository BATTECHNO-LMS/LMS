# Phase 07 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts and synthetic repositories. No production writes. No student code was executed on the host.

## Dependency re-check

- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/fieldTraining.taskLibrary.unit.test.js` — 2/2
- `tests/fieldTraining.submissionConfig.unit.test.js` — 6/6
- `tests/fieldTraining.learningPath.unit.test.js` — 7/7
- `tests/fieldTraining.rubric.unit.test.js` — 5/5
- `tests/fieldTraining.aiEvaluation.unit.test.js` — 7/7
- `tests/fieldTraining.policy.fixedComponents.characterization.unit.test.js` — 1/1
- `tests/baselineManifest.test.js` — 21/21

## Unit

- `tests/fieldTraining.codeAssessment.unit.test.js` — 8/8

Covered authorized GitHub URL parsing, credential rejection, synthetic repository access, missing files, immutable frozen commits, private-test confidentiality, malicious archive paths, disabled execution, refused secret and network access, timeout policy bounds, and failed cleanup reporting.

Timeout, resource exhaustion, secret access, and network access were tested at the execution gate. The synthetic malicious programs were not run, because a hardened isolated worker is unavailable.

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.codeAssessment.integration.test.js` — 1/1

Covered missing required files, credential rejection, frozen commit persistence, later-head drift without rewriting the frozen commit, student confidentiality, blocked execution, and rejection of fabricated automated results.

## Live local API and browser

Database: `lms_v1_spec_tasks`

GitHub verification used the local synthetic fixture because authorized live GitHub credentials are not configured.

- Programming task created: `d085b2a1-14dc-4d9f-91dc-e6580a53d173`
- Missing-files submission returned 400
- Accessible synthetic submission returned 200 with submission `6a73a7ad-7677-47e8-9363-51ad549a7a55`
- Frozen commit remained `aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa` after a later head `bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb`
- Execution request stayed `executed: false` with status `blocked`
- Student payload omitted `PHASE07_PRIVATE_TEST` and `PHASE07_SECRET_OUTPUT`
- Official score remained `null`
- Instructor English and Arabic pages showed assessment configuration, frozen commit, and the isolation blocker
- Student Arabic and English task views showed the frozen commit and did not leak private tests
- Mobile-width instructor view showed the Arabic assessment panel without horizontal overflow

## Screenshots

Browser screenshot capture failed because the Grok Build window was hidden or minimized and the page could not paint a frame.
