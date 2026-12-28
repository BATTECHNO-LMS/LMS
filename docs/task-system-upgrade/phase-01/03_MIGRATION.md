# Phase 01 migration

File: `backend/prisma/migrations/20261221180000_specialization_based_task_assignment/migration.sql`

Additive and backward-compatible. Existing tasks default to `ALL_SPECIALIZATIONS` and keep `is_required`.

Applied only to local databases `lms_v1_spec_tasks` and `lms_v1_spec_tasks_it`.

Production apply requires explicit owner authorization and was not executed.
