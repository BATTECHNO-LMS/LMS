# Phase 05 — Model answers, evaluation rubrics, and acceptance criteria

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

The existing academic `rubrics` and `rubric_criteria` tables were extended. Field-training grading snapshots, protected reference materials, and criterion-level drafts were added beside the current submission review workflow.

## Phase 01–04 dependencies

Specialization assignment, library snapshots, typed submissions, and learning-path locks remain in force. Their unit tests were re-run and passed before this phase.

## Rubric builder

Authorized field-training staff can define:

- Criterion name and description
- Maximum marks and weight
- Performance levels
- Acceptance conditions
- Required evidence
- Mandatory criterion flags
- Grader instructions
- Student visibility

Reusable rubric templates are stored in the existing `rubrics` table. Task-specific attachment freezes a `field_training_rubric_versions` snapshot. Editing a shared academic rubric from the field-training builder clones a field-training copy instead of rewriting the academic original.

The server rejects invalid weights, out-of-range marks, and publication when weights do not total 100. Administrators can publish selected criteria separately from rubric attachment and can set the task grading scale used for transparent normalization.

Criterion scores are normalized to the existing task grading scale. The Field Training scoring formula was not changed. Published results still write `manual_score` and `max_score` through the existing review workflow.

## Model answers and reference solutions

A protected administrative section stores owner-supplied:

- Model answers
- Reference documents
- Reference code
- Expected outputs
- Test cases
- Common mistakes
- Expected implementation behavior
- AI evaluation instructions

No reference solution is generated automatically.

These materials are omitted from student task APIs and student pages. Students cannot open the administrative evaluation endpoint.

## Student-facing criteria

Administrators can publish selected criteria and acceptance requirements. Public criteria exclude grader instructions and private reference materials.

## Grading workspace

Authorized graders can review the submission, inspect the frozen rubric version, enter criterion marks, add evidence-based feedback, save a draft, validate the total, and publish through the existing authorized review path.

Drafts do not change the official score. Published grades keep the rubric version used at grading time.
