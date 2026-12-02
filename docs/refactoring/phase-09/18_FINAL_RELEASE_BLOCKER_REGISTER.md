# 18 — Final release blocker register (Phase 9 admission)

| ID | Status | Blocks deploy? | Required action |
|----|--------|----------------|-----------------|
| MOBILE | OPEN / BLOCKED | **YES** (unless web-only exception) | Gradle≥9.3.1 or Flutter pin + emulator runtime **or** owner web-only exception |
| WEB_ONLY_EXCEPTION | MISSING | **YES** while MOBILE open | Explicit owner approval text on file |
| P8B-SCHEMA-001 | FIXED, owner ack missing | **YES** | Owner acknowledge mapping-only `@@map("content_publish_status")` |
| CMS-SCHEMA-DRIFT | OPEN | **YES** (release risk) | Reconcile client/DB; no unauthorized prod migrations |
| UPGRADE-PATH prod checkpoint | UNKNOWN | **YES** at Batch B | Read-only prod migration metadata + owner approval if pending |
| FT / AUTH / TENANT / CLS / NET / FINAL-BUILD (8C) | CLOSED locally | No (for those items) | Preserve evidence; re-verify on final frozen artifact if tree changes |

Admission: **FAILED**. Production changes: **NONE**.
