# 03 — CMS physical migration gate

Proposal reviewed: `20261201120000_cms_schema_alignment`  
Source: `docs/refactoring/phase-09-final-certification/03_CMS_MIGRATION_PROPOSAL.sql`

## Production comparison (read-only)

| Proposed change | Production state |
|---|---|
| 14 ADD COLUMN statements | **All target columns already present** |
| Create/convert `managed_popup_status` | **Already exists** with exact labels `DRAFT,PUBLISHED,PAUSED,ARCHIVED` |
| `managed_popups.status` udt | `managed_popup_status` |
| Popup status aggregates | `ARCHIVED=2`, `PAUSED=2` (no unsupported labels observed) |
| Proposal applied in `_prisma_migrations` | **NO** (and not required as a physical delta) |
| Migration history rows | **74** finished migrations; latest includes `20261020160000_field_training_phase3_qr_intervention_external` |

## Gate decision

**Physical SQL execution: NOT REQUIRED for current production schema.**

Do **not** insert the candidate into the active Prisma migration chain solely to “catch up” naming. Doing so would risk no-op or conflicting history against an already-aligned physical schema.

## Residual Prisma client risks corrected locally (mapping-only)

Incorrect candidate `@map` aliases removed/adjusted to match production column/enum names:

- `content_publish_status` map → removed (use `help_content_status`)
- `user_guide_status` enum added for `user_guides.status`
- `channel_seen` / `channel_type` / `content_version` / `skippable` / `page_routes` / `max_displays` / `is_blocking` / `cta_label_ar` maps removed where production uses the Prisma field names directly

## Owner approval still required before deploy

Approve that:

1. No CMS physical ALTER will be executed in this cutover.
2. Application deploy may proceed with the production-aligned Prisma schema only after the enum mapping decision in `02_…` is signed.
