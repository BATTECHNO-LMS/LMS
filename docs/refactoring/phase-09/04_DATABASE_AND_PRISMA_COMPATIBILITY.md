# 04 — Database and Prisma compatibility

## Local / disposable evidence (Phase 8C)

- Mapping-only: `help_content_status` → `@@map("content_publish_status")`
- SQL type: `content_publish_status`
- Migration ID: `20260729120000_content_help_cms`
- Physical DB change: **not required** for the map alone
- Owner approval: **not recorded**

## Production

**NOT INSPECTED.** No production Neon access in this Phase 9 attempt.

Production migration checkpoint remains an open deploy gate. Synthetic 40→68 upgrade is not production proof.
