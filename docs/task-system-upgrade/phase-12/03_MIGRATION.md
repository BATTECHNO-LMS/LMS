# Phase 12 — Migration

Additive migration: `20261221280000_career_portfolio_readiness`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- `field_training_career_portfolios`
- `field_training_career_projects`
- `field_training_career_readiness_rules`

Default readiness activities are seeded as configuration only. No student grades, access rights, completion decisions, or fabricated credentials are written by this migration.

New portfolios are private by default. Share tokens are created only after an explicit student opt-in.
