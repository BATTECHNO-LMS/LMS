# Phase 02 — Migration

Additive migration: `20261221190000_task_library_curriculum_templates`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- Opportunity tasks: `is_published`, `library_template_version`, `library_snapshot_json`
- Unique published instance per opportunity and library template
- Template metadata, instruction references, attachments, grading references, and version counter
- Configurable category table
- Immutable template version snapshots
- Curriculum fields on existing pathway tables

Existing tasks default to `is_published = true`, so current student visibility is unchanged until a draft apply is used.
