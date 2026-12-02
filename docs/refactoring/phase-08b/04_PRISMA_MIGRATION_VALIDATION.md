# 04 — Prisma migration validation

## Scenario A — Fresh installation

1. Reset public schema on disposable DB.
2. `ALLOW_EMPTY_DB_INIT=true npm run db:init-empty` (baseline v1, 27 resolved).
3. `prisma migrate deploy` for post-cutoff migrations.

| Metric | Value |
|--------|-------|
| Migrations applied | **68** |
| Failures | **0** |
| First | `20260413120000_attendance_records` |
| Last | `20261020160000_field_training_phase3_qr_intervention_external` |
| `completed_training_hours` | integer DEFAULT 0 present |

Evidence: `manifests/migrate-fresh.txt`.

## Scenario B — Upgrade-path

**NOT_TESTED** — exact historical starting schema checkpoint was not reconstructed in a second disposable database without fabricating a baseline.

## Defect found

**P8B-SCHEMA-001:** Prisma enum `help_content_status` did not match SQL type `content_publish_status`. Fixed with `@@map("content_publish_status")` (no migration rewrite). Verified by creating `help_categories` row.
