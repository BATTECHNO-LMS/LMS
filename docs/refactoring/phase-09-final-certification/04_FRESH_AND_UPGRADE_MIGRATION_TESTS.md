# 04 — Fresh and upgrade migration tests

Evidence: `manifests/cms-migration-scenarios.json`, `evidence/cms-migration-scenarios.log`

| Scenario | Result | Detail |
|---|---|---|
| A Fresh install (68 migrations + proposal) | **PASS** | `user_guides.version/published_by_id` present; enum labels exact |
| B Historical upgrade with synthetic CMS rows | **PASS** | Counts preserved |
| C Popup status preservation (DRAFT/PUBLISHED/ARCHIVED) | **PASS** | before === after |
| D Invalid existing enum labels | **PASS** (fail-closed) | abort message |
| D Unknown row status | **PASS** (fail-closed) | abort message |
| E Previous app compatibility | See `06_…` | portalType contract gap for old mobile |
| F New app compatibility | See Android + CMS tenant | PASS |

Dedicated disposable DBs used: `eprojecto_cms_fresh_cert`, `eprojecto_cms_upgrade_cert`, `eprojecto_cms_invalid_cert`, `eprojecto_cms_badrow_cert`.
