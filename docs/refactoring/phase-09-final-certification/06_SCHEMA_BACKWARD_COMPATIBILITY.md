# 06 — Schema / API backward compatibility

## Previous application vs migrated schema

| Surface | Compatibility |
|---|---|
| Additive CMS columns | Forward-compatible for older Prisma clients that omit unknown columns in selects (older Node app builds that do not SELECT new fields remain OK) |
| `managed_popups.status` type change to `managed_popup_status` | Older SQL expecting `content_publish_status` may break on writes of `PAUSED`; reads of shared labels OK |
| Mapping-only `channel_seen` | No DB change |

## Existing released mobile API contract

| Contract | Finding |
|---|---|
| Login without `portalType` | **FAIL** — backend returns `VALIDATION_ERROR` / `portalType Required` |
| Login with `portalType=UNIVERSITY` | **PASS** (integration test) |
| `/api/auth/*` and `/api/v1/*` dual mounts | Both respond |

**Impact:** already-installed mobile builds that omit `portalType` are incompatible with the current backend login validator. Candidate mobile source now sends `portalType: UNIVERSITY`. Publishing a mobile update is **out of scope** for this phase; owner must decide backend defaulting vs mandatory mobile update before production cutover.
