# 12 — Production Migration Results

## Status

No production migration was executed. The release gates for credential remediation, recovery point, and host access were not met.

## Startup safety

| Stage | Previous | Release candidate |
|---|---|---|
| CI | Initializes disposable databases | Same, on loopback databases only |
| Build | `npm ci` and `prisma generate` | Unchanged |
| Application startup | `prisma migrate deploy` with up to five attempts | Verifies history and refuses to start if migrations are pending or failed |
| Worker startup | In-process after the API starts | Unchanged, and disabled without an AI provider |
| Deployment | Docker Compose on the VPS | Same, with an explicit migration step first |

`backend/scripts/release-migrate.js` is the controlled migration step:

- `plan` is read-only and prints pending migrations, checksums, and a digest.
- `apply` requires `RELEASE_MIGRATION_DIGEST` and `RELEASE_MIGRATION_HOST`.
- It uses the direct Neon endpoint, a 10-second lock timeout, and a 120-second statement timeout.
- It runs once and stops on any failure.
- Prisma's advisory lock serializes concurrent runs.

The timeout options were confirmed on the direct Neon endpoint with a read-only query.

## Execution procedure

Run on the VPS after building the new image and before replacing the running container:

```sh
docker compose run --rm --no-deps backend node scripts/release-migrate.js plan
docker compose run --rm --no-deps \
  -e RELEASE_MIGRATION_DIGEST=fbde0127095d720b56b6f98e8a6070f652df3b13acfb667f194c9a9c94de7e44 \
  -e RELEASE_MIGRATION_HOST=ep-divine-dust-ajorp5w4.c-3.us-east-2.aws.neon.tech \
  backend node scripts/release-migrate.js apply
```

## Protected counts at preflight

| Table | Rows |
|---|---|
| users | 889 |
| organizations | 18 |
| universities | 11 |
| field_training_opportunities | 10 |
| field_training_applications | 477 |
| field_training_tasks | 26 |
| field_training_task_submissions | 1,165 |
| field_training_attendance | 2,565 |
| field_training_completion_letters | 248 |
| training_programs | 8 |
| training_enrollments | 95 |
| training_certificates | 45 |
| certificates | 2 |
| managed_popups | 4 |
| help_articles | 41 |

Record these counts again immediately before and after migration.

## Post-migration checks

- `plan` reports no pending or failed migrations.
- The 14 `admission_*` tables and the new task-system tables exist.
- No invalid indexes or unvalidated constraints were introduced.
- Protected counts are unchanged apart from legitimate user activity.
- The legacy submission without `max_score` is unchanged.
