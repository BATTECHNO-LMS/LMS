# Phase 05 — Migration

Additive migration: `20261221210000_rubrics_model_answers_grading`

Applied only to isolated local databases:

- `lms_v1_spec_tasks`
- `lms_v1_spec_tasks_it`

Production Neon was not migrated.

## Changes

- Existing `rubric_criteria` gained marks, levels, acceptance, evidence, mandatory, grader instructions, student visibility, and sort order
- Opportunity tasks gained `rubric_id`, `rubric_version_id`, `criteria_published`, and `grade_scale`
- `field_training_rubric_versions`
- `field_training_task_reference_materials`
- `field_training_submission_rubric_grades`

Legacy tasks without a rubric keep the previous manual-score review workflow.
