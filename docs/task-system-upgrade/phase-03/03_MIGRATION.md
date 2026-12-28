# Phase 03 — Migration

Additive migration: `20261221193000_multi_type_flexible_submissions`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- Opportunity tasks: `task_type`, `submission_config`, `linked_assessment_id`
- Templates: `task_type`
- Submissions: `submission_payload`, `receipt_code`, `idempotency_key`, `is_draft`, `draft_saved_at`, `submitted_file_history`
- Unique indexes for receipt codes and per-student idempotency keys when those values are present

Legacy tasks keep null type fields and continue using the previous submission contract.

The integration database already contained the earlier schema, but its Prisma migration history was incomplete. Existing migrations were recorded as applied locally, then this additive migration was deployed. No production database was touched.
