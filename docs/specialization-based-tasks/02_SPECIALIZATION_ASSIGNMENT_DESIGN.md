# Specialization assignment design

## Modes

- `ALL_SPECIALIZATIONS`: legacy behavior. `is_required=true` → MANDATORY, `false` → OPTIONAL.
- `SELECTED_SPECIALIZATIONS`: one requirement per university program / canonical specialty / approved group. Unconfigured specializations default to `NOT_APPLICABLE`.
- `SELECTED_STUDENTS`: only listed enrolled students receive MANDATORY or OPTIONAL.

## Precedence

1. `ADMIN_OVERRIDE` student assignment
2. Mode assignment (`SELECTED_STUDENTS` row or specialization rule)
3. Opportunity-wide default

## Unmapped students

If a student has neither `university_specialty_id` nor `specialty_id`, and the task has any MANDATORY specialization rule, the resolver assigns MANDATORY with source `UNRESOLVED_MAPPING_FAIL_CLOSED`. The student is listed separately in preview and is never silently excluded.

## Mapping

Groups are explicit (`field_training_specialization_groups` + approved members). Names are never auto-matched.

## Source of truth

`is_required` remains the ALL-mode switch. For other modes it is derived as “any mandatory assignment exists” so legacy dashboards do not invent a second required flag. Student-facing lists, submit authorization, progress, scoring, and eligibility all call `resolveTaskAssignment`.
