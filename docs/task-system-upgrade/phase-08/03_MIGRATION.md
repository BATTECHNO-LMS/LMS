# Phase 08 — Migration

Additive migration: `20261221240000_skills_competency_evidence`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- `field_training_skills`
- `field_training_competency_rules`
- `field_training_task_skill_mappings`
- `field_training_competency_snapshots`

A default documented competency rule row is inserted when none exists. Skill ratings are not seeded.
