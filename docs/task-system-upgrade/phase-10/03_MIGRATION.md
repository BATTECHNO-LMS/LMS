# Phase 10 — Migration

Additive migration: `20261221260000_team_projects_collaboration`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- `field_training_project_roles`
- `field_training_team_projects`
- `field_training_project_teams`
- `field_training_project_team_members`
- `field_training_project_membership_history`
- `field_training_project_milestones`
- `field_training_project_tasks`
- `field_training_project_submissions`
- `field_training_project_evaluations`

Partial unique indexes protect one active membership per project and student, and one current submission per team and task.

Default role catalog rows are inserted when the codes do not already exist. No student grades, access rights, or completion decisions are written by this migration.
