# Phase 04 — Migration

Additive migration: `20261221200000_learning_paths_prerequisites`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- `field_training_learning_paths`
- `field_training_learning_path_stages`
- `field_training_learning_path_stage_tasks`
- `field_training_task_prerequisites`
- `field_training_learning_path_overrides`
- `field_training_learning_path_history`

Existing opportunities have no path row until an administrator creates one. Unpublished and missing paths do not lock tasks.
