# Database schema and migration plan

Migration: `backend/prisma/migrations/20261221180000_specialization_based_task_assignment/migration.sql`

Additive only:

- Enums for assignment mode, requirement, student assignment kind
- Columns on `field_training_tasks`: `assignment_mode` default `ALL_SPECIALIZATIONS`, category, estimated hours, library template, unconfigured policy
- Tables: specialization groups/members, task specialization rules, student assignments, assignment history, task templates, pathway templates/tasks/applications

Existing task IDs, submissions, grades, and attachments are unchanged.

## Safety

- Do **not** run this migration against production Neon.
- Local isolated database used for development: `lms_v1_spec_tasks` on `127.0.0.1:5432`.
- Production apply requires explicit owner authorization.
