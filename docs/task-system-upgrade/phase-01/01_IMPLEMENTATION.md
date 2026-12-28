# Phase 01 — Specialization-based assignment engine

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

## Behavior

One task can target multiple academic specializations without duplicating the task or opportunity.

Assignment modes:

- `ALL_SPECIALIZATIONS`
- `SELECTED_SPECIALIZATIONS`
- `SELECTED_STUDENTS`

Requirements: `MANDATORY`, `OPTIONAL`, `NOT_APPLICABLE`.

Precedence: individual override → specialization or selected-student rule → opportunity-wide default.

Specializations come from `specialties` and `university_specialties`. Cross-university equivalence uses approved `field_training_specialization_groups` membership. A university-specific rule does not silently match another university through a shared canonical specialty.

Unconfigured specializations in selected mode default to `NOT_APPLICABLE`.

Unmapped enrolled students enter `ADMIN_REVIEW_REQUIRED`. Mandatory specialization tasks fail closed for them instead of silently dropping the requirement. Approved unmapped students can open their enrolled opportunity so the review state is visible.

`is_required` remains the all-specializations source of truth. Final-task flag stays independent of applicability.

Students see applicable mandatory and optional tasks only. Direct task, instruction-file, and submission-file access uses the same resolver.

Mandatory progress, official 40-mark task scoring, completion gates, and reports use only applicable mandatory tasks. Optional tasks do not block completion or enter the official denominator.

A zero applicable-mandatory denominator does not award 40/40 and does not declare task completion.

Published assignment changes require an explicit confirmation and reason. Completed enrollments keep their previous requirement unless an authorized apply-to-completed flag is set. Existing submissions and grades are preserved.

## Local fixture

Isolated database: `lms_v1_spec_tasks`  
Opportunity: `fb3849d0-69a8-4d27-9cf6-739552ffec7b`  
Synthetic accounts only. No real academic assignments, model answers, or student grades were created.
