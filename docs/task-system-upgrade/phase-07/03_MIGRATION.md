# Phase 07 — Migration

Additive migration: `20261221230000_github_secure_code_assessment`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- `field_training_code_assessment_configs`
- `field_training_github_revisions`
- `field_training_code_execution_jobs`

Private test cases are stored on the assessment configuration table and are not copied into student-visible payloads.
