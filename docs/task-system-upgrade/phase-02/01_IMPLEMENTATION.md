# Phase 02 — Central task library and reusable curriculum templates

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

The existing `field_training_task_templates` and `field_training_pathway_templates` models were extended. No parallel task entity was introduced. Opportunity tasks remain the published assignment instances.

## Phase 01 dependency

Phase 01 assignment modes, personalized student visibility, and official task scoring remain in force. Phase 01 unit tests were re-run and passed before and after this phase.

## Library behavior

Authorized administrators can create, edit, search, filter, preview, duplicate, archive, and reuse templates.

Each template stores:

- Stable code
- Title and description
- Configurable category and tags
- Difficulty and estimated hours
- Applicable specializations and default assignment JSON
- Instruction storage references and supporting attachment references
- Submission configuration, grading mode, rubric reference, and model-answer reference
- Current version number

Categories live in `field_training_task_library_categories`. The migration seeds only neutral defaults: professional development and final project. Academic content is owner-supplied.

The library page provides table and card views, filters, pagination, and bulk selection.

## Versioning

Template edits create a new `field_training_task_template_versions` snapshot and increment `current_version`.

Applying a template copies the current snapshot onto the opportunity task, including `library_template_version` and `library_snapshot_json`. Later template edits do not change existing deadlines, published requirements, submissions, or grades.

Administrators can preview a newer version and adopt it only with explicit confirmation. Adoption preserves the opportunity due date and does not rewrite submissions or grades.

Instruction and attachment files are reused by storage reference. Apply does not duplicate physical files.

## Curriculum templates

Pathway templates now store applicable specializations, estimated workload, final-project requirements, status, ordered groups, mandatory/optional requirement, suggested due offsets, and prerequisite template references.

No real training program is auto-populated.

## Bulk assignment

Administrators can preview selected templates or an entire curriculum against an existing opportunity. The preview reports total tasks, duplicates, mandatory and optional tasks by specialization, estimated workload, and dates/deadlines.

Apply runs in a transaction, skips existing opportunity/template pairs, and is protected by a partial unique index on `(opportunity_id, library_template_id)`.

Draft apply creates unpublished tasks. Students do not see unpublished tasks. Publication is a separate explicit action.
