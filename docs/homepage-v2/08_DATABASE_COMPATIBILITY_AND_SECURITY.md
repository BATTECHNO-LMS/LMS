# 08 — Database Compatibility and Security (Homepage CMS)

## Executive summary

Homepage 2.0 **must not** tie public marketing claims to operational LMS tables (`universities`, enrollments, etc.) without explicit definition and owner sign-off. This CMS scaffold is **file-first** and introduces **zero** schema changes.

## Why no new tables yet

| Risk if we rush DB storage | Mitigation in this phase |
|----------------------------|---------------------------|
| Partner list drifts from signed MoU / press sources | Single register in code + doc `02` |
| `universitiesCount` confused with FT partner count | Register count `FT_CONF_PARTNER_COUNT` only |
| Un-audited CMS edits on production | No write APIs; admin UI is read-only for register |
| Migration drift across environments | No migrations, no `db push` |

## Existing `system_settings` compatibility

Prisma model (already in production baselines):

```text
system_settings (setting_key UNIQUE, setting_value JSONB, ...)
```

Current product usage:

- Landing visit counter key `landing_page_visits` (incremented by landing-stats repository).
- Admin settings module allowlist: `platform_name`, `timezone`, `default_locale`, `support_email` only.

**Homepage draft keys are not added** in this batch because:

1. Allowlist would need code change + security review.
2. JSON blobs lack row-level versioning and content audit parity with announcements/help.
3. Owner has not approved homepage-specific keys.

If later approved, prefer keys such as `homepage_sections_published` with strict JSON schema validation and `super_admin`-only writes — still **not** a substitute for the verified partner register.

## Static register as verified source

| Property | Rule |
|----------|------|
| Location | `frontend/src/features/homepage/academicPartners.register.js` |
| Human spec | `docs/homepage-v2/02_ACADEMIC_PARTNERSHIP_REGISTER.md` |
| Tier `FT-CONF` | Only tier counted as confirmed field-training partners on the landing page |
| `agreementDatePublic` | Set only when press-published; never guessed |
| Logos / URLs | `null` when not approved — UI uses initials plate |

Admin CMS **displays** this array; edits require a code change and owner review, not SQL.

## Proposed additive schema (NOT APPLIED)

The following is **documentation for owner approval only**. Do not run migrations until explicitly requested.

### `homepage_sections`

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `section_key` | VARCHAR UNIQUE | e.g. `partners-ft`, matches `homepageAdmin.shared.js` |
| `visible` | BOOLEAN | Published visibility |
| `sort_order` | INT | Optional override |
| `draft_visible` | BOOLEAN NULL | Staging |
| `updated_by` | UUID FK → users | |
| `updated_at` | TIMESTAMPTZ | |

### `homepage_partners`

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `register_id` | VARCHAR UNIQUE | Links to `academicPartners.register.js` `id` |
| `override_name_ar` | TEXT NULL | Rare display override; must not contradict legal name without owner sign-off |
| `override_name_en` | TEXT NULL | |
| `hidden` | BOOLEAN DEFAULT false | Hide on landing without deleting register row |
| `sort_order` | INT NULL | |
| `published_at` | TIMESTAMPTZ NULL | |
| `source_ref` | TEXT | Doc `02` source id e.g. `S-006` |

**Invariant:** Public API must **fail closed** — if a DB row disagrees with the register, serve register values and log a configuration error.

## Authorization alignment

| Layer | Pattern |
|-------|---------|
| Frontend route | `/admin/*` + `ADMIN_ROLE_SET` (same tree as announcements) |
| Future write APIs | Mirror `announcements.routes.js`: `authenticate` + `authorizeRoles('super_admin', 'admin')` with global-vs-tenant rules in service layer |
| Public read | No auth; no PII; stats endpoint already rate-limited / monotonic counter only |

## Security checklist for a future writable CMS

- [ ] Audit actions (`homepage.section.update`, `homepage.partner.hide`, …) in `auditActions.js`
- [ ] Optimistic locking or version column on published config
- [ ] Separate draft vs published rows or status enum
- [ ] Validation against register tier enum and allowed program keys
- [ ] No arbitrary HTML in partner fields (plain text + URLs only)
- [ ] E2E test: non-admin cannot reach admin route; admin cannot POST until routes exist

## Flutter / mobile

Out of scope — no Flutter changes in this scaffold.

---

## Homepage 2.0 batch confirmation (Dec 2026)

| Claim | Evidence |
|-------|----------|
| No Prisma schema edits for homepage CMS | No new models in repo for this initiative |
| No `db push` / production migration | Per owner constraint |
| Partner edits require git + review | `academicPartners.register.js` |
| `settings.repository.js` allowlist unchanged | Still only `platform_name`, `timezone`, `default_locale`, `support_email` |
| Public stats remain separate table semantics | `landing_page_visits` etc. — not repurposed for homepage drafts |

**Writable CMS checklist (§Security checklist):** all items remain **unchecked** until owner approves schema in §“Proposed additive schema”.

Cross-links: `07_CMS_IMPLEMENTATION.md`, `10_TEST_RESULTS.md`, `11_FINAL_HOMEPAGE_V2_REPORT.md`.