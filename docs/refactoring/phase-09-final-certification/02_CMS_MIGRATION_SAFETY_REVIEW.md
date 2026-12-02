# 02 — CMS migration safety review

## Proposal location

- Active review SQL: `03_CMS_MIGRATION_PROPOSAL.sql`
- Outside-chain candidate copy: `migration-candidate/20261201120000_cms_schema_alignment.sql`
- **Not** inserted into `backend/prisma/migrations/`

## Safety corrections vs prior draft

| Issue in prior draft | Correction |
|---|---|
| `ELSE 'DRAFT'` silent remap | Removed. Unsupported statuses → `CMS_MIGRATION_ABORT` |
| `duplicate_object` treated as compatibility | Existing `managed_popup_status` labels must equal exactly `DRAFT,PUBLISHED,PAUSED,ARCHIVED` |
| ADD COLUMN IF NOT EXISTS only | Precondition block aborts on incompatible existing types |
| Missing backfills | Singular→array / array→singular backfills added where historical columns exist |
| Additional drift | Prisma `announcement_user_states.channel_code` mapped to SQL `channel_seen` (mapping-only; not in physical SQL) |

## Locking / transactional notes

- Wrapped in `BEGIN`/`COMMIT` (single transaction on disposable tests).
- `ALTER TYPE ... ADD VALUE` is **not** used for popup status; new type + column cast.
- Enum column rewrite scans `managed_popups` rows; expect AccessExclusiveLock on that table during cast.
- Additive `ADD COLUMN` with defaults is online-friendly for empty/new columns; still recommend maintenance window for status cast in production.

## Rollback

- Application rollback alone: previous app remains compatible with **additive columns**; popup status type change requires previous app to accept `managed_popup_status` or keep reading via text-compatible casts — see `06_SCHEMA_BACKWARD_COMPATIBILITY.md`.
- Schema rollback is **not** automatic with app rollback; requires separate owner-authorized reverse migration.
- Do not use DB backup restore as automatic app rollback.
