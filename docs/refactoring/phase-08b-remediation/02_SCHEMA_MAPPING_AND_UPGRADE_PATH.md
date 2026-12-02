# 02 — Schema mapping (P8B-SCHEMA-001) and upgrade path

## P8B-SCHEMA-001

| Item | Value |
|------|-------|
| Prisma enum | `help_content_status` |
| Original | Enum without `@@map` (name mismatch vs SQL) |
| Updated | `@@map("content_publish_status")` |
| SQL enum | `content_publish_status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`) |
| Migration | `20260729120000_content_help_cms` |
| Root cause | Prisma client enum name ≠ existing PostgreSQL type |
| Physical DB change | **Not required** (mapping-only) |
| Evidence | `manifests/schema-map-evidence.json` |
| help_categories create | PASS in integration-core |

**Owner review required before production approval.** Do not rewrite migration history. Do not use `prisma db push`.

## Upgrade path

- Second disposable DB: `eprojecto_phase8br_upgrade`
- Checkpoint: first **40** migrations via staged `prisma migrate deploy` + `db:init-empty`
- Synthetic universities / users / specialties inserted at checkpoint
- Remaining **28** migrations applied
- Records survived; `completed_training_hours` column present; final `_prisma_migrations` count **68**
- Evidence: `manifests/phase8br-upgrade-path.json` (10/10)

**Limitation:** exact production checkpoint unknown (no production access). Production migrate compatibility remains a deployment gate.

**UPGRADE-PATH: CLOSED for verified historical checkpoint; production gate remains.**
