# 04 — Prisma enum owner-review evidence (P8B-SCHEMA-001)

## Claim verification

Independent verification confirms: **mapping-only** for `help_content_status` → SQL `content_publish_status`. No physical enum rename required for that correction.

## Exact facts

| Item | Value |
|---|---|
| Affected file | `backend/prisma/schema.prisma` |
| Prisma enum name | `help_content_status` |
| SQL enum type | `content_publish_status` |
| Values | `DRAFT`, `PUBLISHED`, `ARCHIVED` |
| Migration defining SQL type | `20260729120000_content_help_cms` |
| Physical DB change required for this map | **NO** |
| New migration required for this map | **NO** |
| Prisma client generation | **PASS** (`evidence/prisma-generate2.log`) |
| Disposable PG compatibility | **PASS** (CMS create/read; prior integration-core) |

## Original vs updated declaration

Original (broken): enum `help_content_status` without `@@map` → client expected non-existent SQL type name.

Updated:

```prisma
enum help_content_status {
  DRAFT
  PUBLISHED
  ARCHIVED

  @@map("content_publish_status")
}
```

## Related note (not part of P8B-SCHEMA-001)

`user_guides.status` now uses `help_content_status` (same SQL type). A separate `user_guide_status` enum was removed from the schema to avoid Prisma’s “duplicate database name” validation when multiple enums `@@map` the same SQL type.

`managed_popup_status` remains a **distinct** Prisma enum and requires a physical SQL type (see CMS report) because the app uses `PAUSED`.

## Owner approval statement (copy/sign)

> I approve the Prisma mapping-only correction `enum help_content_status { … @@map("content_publish_status") }` for production deployment of the current EPROJECTO candidate. I understand this does not alter PostgreSQL enum storage and does not authorize `prisma db push`, `migrate reset`, or unrelated schema changes.

**Owner approval recorded in this remediation:** **NO** (not provided).
