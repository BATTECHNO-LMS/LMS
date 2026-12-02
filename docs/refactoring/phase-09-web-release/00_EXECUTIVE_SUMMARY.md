# Phase 9 web/backend release — executive summary

**Measured:** 2026-12-01  
**Scope:** Website + Express backend only (owner web-only exception).  
**Mobile:** `MOBILE_RELEASE_DEFERRED_BY_OWNER`

## Current web/backend status

# `DEPLOYMENT_BLOCKED_BY_SCHEMA_APPROVAL`

Read-only production preflight completed. Controlled cutover is **not** started.

## Why blocked

1. The previously proposed Prisma `@@map("content_publish_status")` does **not** match production.
2. Production physical CMS columns from the certified SQL proposal already exist — **no ADD COLUMN / enum conversion migration is required** for this release.
3. Additional incorrect `@map` aliases in the candidate Prisma schema would have pointed at non-existent production columns (`channel_seen`, `channel_type`, `content_version`, `skippable`, `page_routes`, `max_displays`, `is_blocking`, `cta_label_ar`).
4. Local candidate was corrected to match production names; owner must explicitly approve the **corrected** mapping posture before deploy.

## Completed this session

| Item | Result |
|---|---|
| Legacy `portalType` inference (unambiguous only) | Implemented + 6/6 unit tests PASS |
| SSH preflight (`srv1829646` / `/root/eprojecto`) | PASS (read-only) |
| Neon CMS metadata preflight | PASS (read-only) |
| Physical migration necessity | **NOT REQUIRED** on current production |
| Production SQL executed | **NO** |
| Deployment cutover | **NO** |

## Mobile

Deferred by owner. Not a web deployment failure.
