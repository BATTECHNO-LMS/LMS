# Phase 12 — Test evidence

Isolated local PostgreSQL only. Synthetic accounts. No production writes.

## Dependency re-check

- `tests/fieldTraining.taskAssignment.unit.test.js` — 12/12
- `tests/fieldTraining.policy.fixedComponents.characterization.unit.test.js` — 1/1
- `tests/baselineManifest.test.js` — 22/22
- `tests/auditRegistry.unit.test.js` — 6/6

## Unit

- `tests/fieldTraining.careerPortfolio.unit.test.js` — 3/3

Covered demonstrated-only competency mapping, readiness completion from approved assignment evidence, public stripping of private identifiers, and Arabic RTL PDF HTML.

## Integration

Database: `lms_v1_spec_tasks_it`

- `tests/fieldTraining.careerPortfolio.integration.test.js` — 1/1

Covered verified achievement mapping, exclusion of unapproved submissions, portfolio editing, project showcase, private-by-default sharing, public preview, share-link access, `noindex` headers, share revocation, unauthorized PDF access, instructor review, academic listing, and other-university admin denial.

## Live local verification

Database: `lms_v1_spec_tasks`

- CS student saved claims and a showcase project
- Verified list included passed assignments such as `Common CV Task` and omitted unapproved work
- CV development completed from approved assignment evidence; other activities stayed incomplete without matching evidence
- English and Arabic PDFs returned `application/pdf`
- Unauthenticated portfolio and PDF requests returned 401
- Public share showed only selected sections, omitted student numbers and grades, and used `noindex,nofollow`
- Revoked share links returned 404 and the public page showed unavailable
- Instructor and admin could review the CS portfolio
- Academic reviewer listed university-scoped students and could not edit readiness rules
- Other-university admin list contained only `Other University Student`; CS detail returned 403

## Browser workflows

Verified without screenshots:

- Student portfolio editor, verified achievements, showcase, readiness dashboard, export controls, preview, share, and revoke
- Instructor student list and CS detail
- Admin student list, CS detail, and readiness-rule form
- Academic read-only university-scoped list
- Public share page and revoked unavailable state
- Arabic RTL and English labels
- 390 px student portfolio with no horizontal overflow

## Screenshots

Screenshot capture failed because the Grok Build window was hidden or minimized.
