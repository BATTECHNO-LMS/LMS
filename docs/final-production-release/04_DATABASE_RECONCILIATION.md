# 04 — Database Reconciliation

## Production identity

| Item | Value |
|---|---|
| Neon project | `rapid-hill-04093195` |
| Branch | `br-icy-hill-ajknz6pm` |
| Endpoint | `ep-divine-dust-ajorp5w4` (us-east-2) |
| Database | `neondb` |
| Server | PostgreSQL 17.12 |
| Schema fingerprint | `60bf43fee6782345674e55b3ffb5c8f333506cdb373970734f7e3b8656d4d587` |

The fingerprint is SHA-256 over the ordered `table.column:type:nullable` list of the 2,022 public columns. The captured schema used for rehearsal and the live schema at preflight produced the same fingerprint.

## Migration history

- 75 history rows: 72 applied, 3 rolled back, 0 failed.
- `20260729120000_content_help_cms` (two rolled-back rows) and `20260729160000_notification_rules_engine` (one rolled-back row) were later applied successfully. The physical tables exist.
- Three rows exist only in the database: `20260726120000_field_training_attendance_bulk_manual`, `20260727180000_content_help_announcements_popups`, `20260727190000_notification_rule_engine`. Their objects are present and are preserved.
- `20260719120000_field_training_required_hours` has a known historical checksum difference. `prisma migrate deploy` does not re-run it, and the column exists.
- The latest applied migration is `20261226180000_institution_recorded_lectures_parity`, finished 2026-12-26T14:28:46Z.

## Pending sequence

The repository contains 87 migrations. Eighteen are pending on production: the fifteen previously reported and three reconciliation migrations.

| Migration | SHA-256 |
|---|---|
| `20261221180000_specialization_based_task_assignment` | `440fb1561862dbc80140def1b7134566c18e0fe46dca42ebd0ef1fda855c6564` |
| `20261221190000_task_library_curriculum_templates` | `deb0153340084a57f6682797ad697d141bfadbc35d47864b474ccef5fb5190ed` |
| `20261221193000_multi_type_flexible_submissions` | `e1dd62f522ac3cbb95062a99deba4896d86387e5306b469a248d9b5b26420167` |
| `20261221200000_learning_paths_prerequisites` | `3176da7660ab0c2b1975c8098a25db5643844eeee875053a67b41517a8b8d1a3` |
| `20261221210000_rubrics_model_answers_grading` | `ff94841e7c9c70e4b38e988833fb9e906d7236b096f2d8954eeb631d6241c196` |
| `20261221220000_intelligent_grading_resubmission` | `fa546b6928526dfce7edf3e152572692010e96a1469c62bc46b07781cfaf0077` |
| `20261221230000_github_secure_code_assessment` | `57a453f7db30def58e99f100bb9c695010e33fb87dc82cad10ff4253b58ea513` |
| `20261221240000_skills_competency_evidence` | `ee4e7a9107334203645ab9b633fc658632d6756fb3aa972829a2fdab03e7ab0c` |
| `20261221250000_task_analytics_early_warning` | `79704a0fe59ece96bd98034311f06c858006b9fb0990d83b816be6b5fced3fa4` |
| `20261221260000_team_projects_collaboration` | `2c32ca5887193358ff6b4dff521b6d7f298db36aad408e492d9035dea9b44c8d` |
| `20261221270000_academic_integrity_transparency` | `85a82a4c6af828ab5599fbd316641bd8fc10a1876c639e75e757176a8ddba42d` |
| `20261221280000_career_portfolio_readiness` | `5ce91ed4c728e5c9f7d6aac3f96d1b95d15155ffe2f0e907a2c5b552b477bc76` |
| `20261221290000_user_guide_prisma_columns` | `874892ba851203c492856ac1ff8dbdb712594952f531e1a6b1b323b37dd9ffc3` |
| `20261221300000_help_cms_prisma_alignment` | `cb1ffabb9ba168ecc812130bdb0a1879ba3dabbe369227c57c0fc539ae727a1b` |
| `20261221310000_announcements_prisma_alignment` | `c408511bc314a85e55da6bc079097feabf14719ba0763fdcf5e6284885ccbb5a` |
| `20261228100000_cms_canonical_schema` | `f74807a81f2d5553fcce6e1d13cf054761f5e34966dd48ffea8f47f82d540fee` |
| `20261228110000_notification_engine_tables` | `459d90da26fdde8c2feb2cc2d9f1b2b7c0d200fbaa30415c42a8a6329c513b7d` |
| `20261228120000_training_admission_scheduling` | `135cd00f2d98db8042d73b2d92c7ad19e2ae35850796e02296c4aeaf4b61b1ec` |

Plan digest: `fbde0127095d720b56b6f98e8a6070f652df3b13acfb667f194c9a9c94de7e44`

## Compatibility register

| Difference | Resolution |
|---|---|
| Prisma mapped `managed_popups.cta_label` to `cta_label_ar` | Mapping removed. Production already uses `cta_label`. |
| Prisma mapped `announcement_targets.specialization_id` to `specialty_id` | Mapping removed. Production already uses `specialization_id`. |
| Prisma mapped `announcement_channel_code` to `announcement_channel_type` | Mapping removed. Production already uses `announcement_channel_code`. |
| CMS URL columns shorter than the API allows | Widened to 1000 characters. |
| `notifications.deduplication_key` length | Prisma aligned to 320. |
| Notification engine tables absent on fresh installs | Created idempotently. On production only two column widths change. |
| Fourteen admission tables absent | Created by `20261228120000_training_admission_scheduling`. |
| Portfolio service selected nonexistent columns | Service now selects `file_name` and `file_size`. |
| Physical foreign keys on three `field_training_project_*` tables and `trainer_profiles` not declared in Prisma | Preserved. They enforce integrity. |
| 22 production indexes not declared in Prisma | Preserved. |
| `notification_digests.aggregation`, `notification_rules.category`, `notification_rules.channels`, `notifications.priority` defaults or nullability | Preserved. Application writes supply these values. |
| Empty production-only `content_audit_logs` and `content_views` | Preserved. |
| Partial unique indexes on `training_programs.code`, `training_cohorts.code`, `training_assessments.code`, `field_training_career_portfolios.share_token` | Preserved. Equivalent to the Prisma unique constraints. |
| Constraint and index naming differences | Preserved. Naming only. |
| Declared but absent foreign keys on `field_training_portfolio_uploads` (0 rows), `notification_deliveries` (1,623 rows, 2 orphans), `training_finalization_events` (3 rows) | Left unchanged. Adding them would require cleaning orphaned rows and is not needed for application behavior. |
| Legacy CMS columns on fresh installs | Preserved. Unused by the application. |

## Rehearsals

All rehearsals ran on PostgreSQL 17.12.

| Target | Result |
|---|---|
| Fresh database | 87 migrations applied; `db:verify-schema` passed. |
| Captured production schema without records | All 18 pending migrations applied. |
| Production schema with synthetic legacy data | 48 tables and 142 rows. Row counts and per-table fingerprints of every pre-existing column were unchanged. |

The synthetic data covered universities, institutions, users, trainers, opportunities, courses, cohorts, sessions, attendance, tasks, submissions, a grade of 87 without a maximum, assessments, completion records, certificates, CMS content, and notifications.

All 222 Prisma models and the declared enums were readable on each target.

Failure rehearsals covered lock timeout, duplicate objects, a stale plan digest, unique conflicts, an interrupted connection, and concurrent apply attempts, which were serialized by Prisma's advisory lock.

The empty-database and integration sequence also passed on PostgreSQL 16.16, matching the version currently used by CI.
