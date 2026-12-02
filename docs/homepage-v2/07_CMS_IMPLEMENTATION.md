# 07 — CMS Implementation (Homepage Management Center)

**Status:** Scaffold only (no Prisma migrations, no production DB dependency).

## Purpose

Give **global platform admins** (`super_admin`, `admin` — same route shell as Content Hub announcements) a single place to:

1. Understand which homepage sections exist in Homepage 2.0 architecture.
2. Preview section visibility (in-memory only).
3. Inspect the **verified academic partnership register** without editing live DB rows.
4. Find authoritative paths for landing i18n, stats definitions, and architecture docs.

## Admin UI entry point

| Item | Value |
|------|--------|
| Route | `/admin/content-hub/homepage` |
| React page | `frontend/src/pages/admin/contentHub/HomepageManagementPage.jsx` |
| Section catalog | `frontend/src/pages/admin/contentHub/homepageAdmin.shared.js` |
| Nav group | Content & help (`adminNavigation.js`) |
| Permissions | Same as announcements: admin shell roles `super_admin` + `admin` under `RoleBasedRoute` / `ADMIN_ROLE_SET` |

## Why there is no save/publish yet

| Concern | Decision |
|---------|----------|
| Partnership claims | Must match `academicPartners.register.js` and doc `02`; not `universities` table rows |
| Section toggles | Would need versioned config + audit; not invented in this batch |
| `system_settings` | Table exists, but `settings.repository.js` **allowlists** only `platform_name`, `timezone`, `default_locale`, `support_email` — homepage keys are intentionally **not** written without owner approval |
| Prisma | **No** new models or migrations in this phase |

The admin page exposes **disabled** Save draft / Publish controls and an in-memory section checklist so UX can be reviewed before persistence is designed.

## Static verified sources (public site today)

| Content | Source |
|---------|--------|
| Partner names, tiers, programs | `frontend/src/features/homepage/academicPartners.register.js` |
| Landing copy | `frontend/src/i18n/locales/{ar,en}/landing.json` |
| Live counters | Existing public `landing-stats` API (see doc `03`) |
| Section order target | doc `05_HOMEPAGE_ARCHITECTURE.md` |

The management center **imports** the register module read-only; it does not duplicate partner data in a new JSON file.

## Future persistence options (not implemented)

1. **Code + PR workflow (recommended near term):** Register and i18n changes via git, owner review, deploy.
2. **Additive tables** `homepage_sections`, `homepage_partners` — see doc `08` (proposed only).
3. **Optional `system_settings` JSON** keys (e.g. `homepage_sections_draft`) only after extending the backend allowlist, audit actions, and validation — never storing unverified partner claims.

## Optional backend endpoint

Not added in this scaffold: the Vite bundle already resolves the register. A future **read-only** GET could re-export the same data for non-React consumers only if required; it would still be file-sourced, not DB-sourced.

## Related files touched in scaffold

- `frontend/src/app/router/index.jsx` — route
- `frontend/src/app/router/lazyPages.js` — lazy import
- `frontend/src/constants/adminNavigation.js` — sidebar link
- `frontend/src/i18n/locales/{ar,en}/navigation.json` — labels

---

## Shipped public homepage vs admin catalog (drift)

The **live** page is `frontend/src/pages/Home.jsx` (v2 sections). The admin `HOMEPAGE_SECTION_CATALOG` in `homepageAdmin.shared.js` was copied from doc `05` **target** architecture and is **not synchronized** with shipped components.

| Admin catalog id | Shipped in `Home.jsx`? | Actual component (if different) |
|------------------|------------------------|----------------------------------|
| `ecosystem` | **Yes** | `EcosystemSection` (catalog `defaultVisible: false` — misleading for preview) |
| `initiative-100k` | **Yes** | `Empowerment100kSection` |
| `portals` / `lifecycle` | **No** | Replaced by `TrainingPathwaysSection`, `FieldTrainingExperienceSection`, etc. |
| `qualifications` | **Partial** | Split: `BtecAppliedSection`, `MicroCredentialsSection`, `CertificationsSection` |
| `features` / `trust` / `cta` | **Partial** | `PlatformCapabilitiesSection`, `SolutionsSection`, `PartnershipCtaSection`, `FaqSection` |

**Action for a future CMS persistence PR:** Regenerate the catalog from `Home.jsx` + section `id` anchors (doc `06` §2) before any publish API accepts toggles.

---

## Verification status (doc batch)

| Item | Status |
|------|--------|
| Route resolves for `super_admin` / `admin` | Wired; **no automated E2E** |
| Save / publish | **Disabled** (by design) |
| Partner table matches register | **Yes** (imports `ACADEMIC_PARTNERS`) |
| Production DB writes | **None** |

See `10_TEST_RESULTS.md` and `11_FINAL_HOMEPAGE_V2_REPORT.md`.