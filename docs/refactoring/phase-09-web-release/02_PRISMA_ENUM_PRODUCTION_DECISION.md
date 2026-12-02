# 02 — Prisma enum mapping — production decision

## Owner-proposed mapping (prior certification)

```prisma
enum help_content_status {
  DRAFT
  PUBLISHED
  ARCHIVED
  @@map("content_publish_status")
}
```

## Production verification (read-only)

| Expectation | Production actual |
|---|---|
| SQL enum `content_publish_status` | **ABSENT** |
| SQL enum `help_content_status` | **PRESENT** — `DRAFT`, `PUBLISHED`, `ARCHIVED` |
| `help_articles.status` / `user_guide_steps.status` | `help_content_status` |
| `user_guides.status` | `user_guide_status` (same labels) |

## Decision recorded

**REJECT** `@@map("content_publish_status")` for production.

**APPROVE (pending owner signature below)** the production-aligned correction:

- `help_content_status` with **no** `@@map` (native SQL name `help_content_status`)
- separate Prisma enum `user_guide_status` for `user_guides.status`
- no PostgreSQL enum rename / ALTER as part of this item

This mapping correction does **not** independently rename or modify the production PostgreSQL enum.

## Owner approval statement (unsigned)

> I approve deploying the Prisma client that uses native SQL enum `help_content_status` (no map to `content_publish_status`) and `user_guide_status` for user guides, matching the verified production database. I understand this does not authorize physical enum ALTER SQL.
