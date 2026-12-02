# 06 — CMS database compatibility tests

## Environment

Disposable PostgreSQL only. Isolation negative controls: **9/9**.

## Results (`manifests/cms-compatibility-results.json`)

| Test | Result |
|---|---|
| `announcements.findMany` | PASS |
| `managed_popups.findMany` | PASS |
| `user_guides.findMany` | PASS |
| Announcement create draft → publish → delete | PASS |
| Popup create draft (cta_label, target_pages) → delete | PASS |
| **Total** | **8/8 PASS** |

## Chrome endpoints (mobile API smoke)

| Endpoint | Status | P2022 |
|---|---|---|
| `/api/v1/announcements/active` | 200 | none |
| `/api/v1/popups/active` | 200 | none |

## Interpretation

After Prisma `@map` remediations **and** disposable physical ALTERs, CMS read/write paths used by dashboard chrome succeed on the local candidate database.

Production remains blocked on owner authorization for the physical subset.
