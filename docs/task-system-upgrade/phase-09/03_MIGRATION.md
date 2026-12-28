# Phase 09 — Migration

Additive migration: `20261221250000_task_analytics_early_warning`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- `field_training_analytics_warning_rules`
- `field_training_analytics_notification_rules`
- `field_training_task_warnings`
- `field_training_task_warning_events`
- `field_training_analytics_notification_log`

Default warning and notification rule rows are inserted when none exist. No student grades, access rights, or completion decisions are written by this migration.
