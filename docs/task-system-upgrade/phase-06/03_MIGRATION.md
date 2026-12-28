# Phase 06 — Migration

Additive migration: `20261221220000_intelligent_grading_resubmission`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- Grading modes `AUTOMATED`, `HYBRID`, and `LIVE`
- Task resubmission and grade-selection fields
- `field_training_submission_attempts`
- `field_training_evaluation_jobs`
- `field_training_proposed_evaluations`

Existing `AI`, `MANUAL`, and `NONE` tasks keep their current publication behavior.
