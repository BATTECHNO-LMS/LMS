# 04 — Prisma enum mapping review (Gate C / P8B-SCHEMA-001)

## Exact change
- Prisma enum: `help_content_status`
- Original: enum without `@@map` (client name ≠ SQL type)
- Updated:
```
enum help_content_status {
  DRAFT
  PUBLISHED
  ARCHIVED
  @@map("content_publish_status")
}
```
- SQL enum: `content_publish_status` (`DRAFT`,`PUBLISHED`,`ARCHIVED`)
- Migration: `20260729120000_content_help_cms`
- Physical DB change: **NOT required** (ORM mapping only)
- Evidence: `manifests/schema-map-evidence.json` (databaseCompatible=true; help_categories create PASS in integration-core)

## Owner review required
Present this mapping-only correction before production approval. Do not rewrite migration history. Do not `prisma db push`. Do not create a new migration.

Upgrade-path 40→68 synthetic evidence preserved from 8B-R. Exact production checkpoint remains a Phase 9 deployment gate.
