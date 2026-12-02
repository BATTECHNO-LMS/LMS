# 01 — Prisma enum certification (P8B-SCHEMA-001)

## Declaration under review

```prisma
enum help_content_status {
  DRAFT
  PUBLISHED
  ARCHIVED
  @@map("content_publish_status")
}
```

## Verification

| Check | Result |
|---|---|
| Historical SQL enum | `content_publish_status` in `20260729120000_content_help_cms` |
| Values | `DRAFT`, `PUBLISHED`, `ARCHIVED` |
| Physical schema change from `@@map` | **NONE** |
| Prisma client generate | **PASS** |
| Application persistence (CMS create/read) | **PASS** on disposable PG |
| Owner approval recorded | **NO** |

## Owner-review statement (unsigned)

> I approve the mapping-only Prisma correction `help_content_status` → SQL `content_publish_status` for production. No PostgreSQL enum ALTER is required for this item alone.
