# 04 — Database reproducibility report

## Scope

Fresh-database reproducibility was tested on disposable local PostgreSQL 16. Production Neon was not accessed. No historical migration file was edited. `prisma db push` was not used.

Phase 14 is referenced by existing maintenance docs as the empty-database initialization path. No separate Phase 14 migration set was present in this checkout, and no owner reconciliation files were present to merge.

## Remote failure

On `fc3c990`, these steps passed:

- baseline manifest validation
- proof that `prisma migrate deploy` alone fails on an empty database (`attendance_status` type missing)
- `db:init-empty`, schema verification, and migration-count verification
- baseline cutoff proof
- catalog seed and test-account seed

The job failed later, in `npm run test:integration`.

## Integration failures and causes

| Test | Remote result | Cause | Fix |
|---|---|---|---|
| complete workflow | expected 200, got 404 | Assessment publish now requires `closes_at`. The test ignored the 400 and submitted an unpublished assessment. | Test now sends a future `closes_at` and asserts publish status 200. |
| same workflow, later | ineligible | Completed hours are stored separately from attendance, and professional evaluation is required. | Test records hours and submits supervisor ratings. |
| same workflow, letter issue | 400 `COMPLETION_LETTER_HOURS_BELOW_MINIMUM` | Letter issuance requires 140 completed hours. | Test records 140 hours and sets opportunity required hours to 140. |
| expelled letter download | expected 403, got 409 | Download gate returns `COMPLETION_LETTER_NOT_CURRENTLY_VALID`. Task access still returns 403. | Assertion now expects 409 and that error code. |
| cross-university report, after Zod 4 | expected 403, got 400 | Fixture UUID was not RFC-valid, so validation failed before authorization. | Fixture UUID is now RFC-valid; assertion remains 403. |

These were outdated fixtures relative to current product gates. Eligibility and authorization assertions were kept.

## Local fresh-database certification

Disposable databases: `lms_ci_prove`, `lms_ci_empty`, `lms_ci_cutoff`, `lms_ci_app`, `lms_ci_test`.

| Check | Result |
|---|---|
| `npm run db:validate-baseline` | PASS |
| `npm run db:prove-empty-migrate-fails` | PASS, deploy fails as expected |
| `npm run db:init-empty` | PASS |
| `npm run db:verify-schema` | PASS |
| `npm run db:verify-empty-migration-counts` | PASS: baseline 27, repository 68, post-cutoff 41, applied 68, pending 0, failed 0 |
| `npm run db:prove-baseline-cutoff` | PASS |
| `npm run test:integration` | PASS: 8 passed, 0 failed |

## Production compatibility

Fresh initialization success does not certify the live Neon schema. Production migration history, drift, and application startup against production were not checked, because production access was forbidden.

Historical migration evidence was preserved. No applied migration SQL was modified.
