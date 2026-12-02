# 05 — CMS schema drift root cause

## Classification summary

Observed Phase 8C P2022 errors were **real application failures**, not false positives:

- `announcements.blocks_usage`
- `managed_popups.cta_label`
- `user_guides.version`

Root cause mixes **(A) ORM naming/mapping mismatch** and **(D) incompatible / missing physical structures**.

## Drift table (selected)

| Object | Expected Prisma | Actual SQL (migration `20260729120000`) | Kind | Correction |
|---|---|---|---|---|
| `announcements.blocks_usage` | Boolean | `is_blocking` | A | `@map("is_blocking")` **applied** |
| `announcements.cta_label` | String? | `cta_label_ar` / `cta_label_en` | A | `@map("cta_label_ar")` **applied** |
| `announcements.max_impressions` | Int? | `max_displays` | A | `@map("max_displays")` **applied** |
| `announcements.version` | Int | `content_version` | A | `@map("content_version")` **applied** |
| `managed_popups.cta_label` | String? | `cta_label_ar` | A | `@map("cta_label_ar")` **applied** |
| `managed_popups.max_impressions` | Int? | `max_displays` | A | `@map("max_displays")` **applied** |
| `managed_popups.version` | Int | `content_version` | A | `@map("content_version")` **applied** |
| `managed_popups.target_pages` | String[] | `page_routes` | A | `@map("page_routes")` **applied** |
| `user_guides.can_skip` / steps | Boolean | `skippable` | A | `@map("skippable")` **applied** |
| `help_articles.version` | Int | `content_version` | A | `@map("content_version")` **applied** |
| `announcement_channels.channel_code` | enum | `channel_type` / `announcement_channel_type` | A | field `@map` + enum `@@map` **applied** |
| `announcement_targets.specialization_id` | Uuid? | `specialty_id` | A | `@map("specialty_id")` **applied** |
| `user_guides.version` | Int | **missing** | D | physical `ADD COLUMN` — disposable only |
| `user_guides.published_by_id` | Uuid? | **missing** | D | physical `ADD COLUMN` — disposable only |
| `managed_popups.published_by_id` | Uuid? | **missing** | D | physical `ADD COLUMN` — disposable only |
| `managed_popups.status` type | `managed_popup_status` incl. PAUSED | `content_publish_status` (no PAUSED) | D | create type + alter — disposable only |
| `managed_popups.target_opportunity_id` | Uuid? | `target_opportunity_ids` Uuid[] | D/C | singular column added on disposable; arrays remain |
| `help_articles.target_university_ids` | Uuid[] | singular `target_university_id` | D/C | array column added on disposable |

## Physical DB modification required for production?

**YES** for the missing columns / popup status type listed as kind D.

**NO** for the `@map` / `@@map` corrections (already in Prisma schema).

Proposed disposable-proven SQL: `scripts/apply-cms-physical-disposable.cjs` (refuses non-`127.0.0.1:55432/eprojecto_phase8b_test`).

**No Prisma migration was inserted into `prisma/migrations`.**  
**No production SQL executed.**  
Owner authorization required before any production ALTER.
