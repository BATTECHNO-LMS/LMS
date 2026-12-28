# Assignment resolver implementation

Canonical server resolver: `backend/src/modules/fieldTraining/fieldTraining.taskAssignment.resolver.js`

Service wrapper: `backend/src/modules/fieldTraining/fieldTraining.taskAssignment.service.js`

## Inputs

- Task row including `assignment_mode`, `is_required`, unconfigured policy
- Specialization rules
- Student assignments / admin overrides
- Student `university_specialty_id` and `specialty_id`
- Explicit approved group memberships

## Outputs

- `applies`
- `mandatory` / `optional`
- `requirement`: `MANDATORY` | `OPTIONAL` | `NOT_APPLICABLE`
- `source`: legacy default, specialization rule, student mode assignment, admin override, or unresolved fail-closed
- `mappingUnresolved`

## Precedence

1. Admin override (`ADMIN_OVERRIDE`)
2. Mode assignment (selected-student row or specialization rule)
3. Opportunity-wide ALL-mode default from `is_required`

## Consumers

The same resolver is used by:

- Student task lists (`decorateTasksForStudent`)
- Submission authorization (`assertStudentCanAccessTask`)
- Admin preview (`previewAssignment`)
- Progress (`calculateTaskProgressForApplications`, personalized report rows)
- Official scoring (`loadBatchContext` decoration before `buildRequiredTaskRows`)
- Completion workflow final-task checks
- Notifications (`listApplicableStudentIds`)

Student reports now personalize mapped tasks before counting progress, so CS reports list only applicable tasks.

## Unmapped students

If a specialization task has any mandatory rule and the student has no mapped specialty, the resolver assigns `MANDATORY` with source `UNRESOLVED_MAPPING_FAIL_CLOSED`. Preview lists those students separately.
