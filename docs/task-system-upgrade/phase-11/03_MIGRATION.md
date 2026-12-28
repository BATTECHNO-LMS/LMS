# Phase 11 — Migration

Additive migration: `20261221270000_academic_integrity_transparency`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- `field_training_integrity_policies`
- `field_training_ai_declarations`
- `field_training_integrity_evidence`
- `field_training_similarity_reports`
- `field_training_integrity_cases`
- `field_training_integrity_case_events`
- `field_training_integrity_questions`
- `field_training_integrity_oral_results`

No student grades, access rights, or completion decisions are written by this migration.
