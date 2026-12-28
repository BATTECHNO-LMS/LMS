# Existing V1 Field Training task architecture

Inspected in `D:\LMS` only. `D:\LMS\eprojecto-v2` was not modified.

## Canonical models

- `field_training_tasks`: title, description, due date, instruction file, `grading_mode`, `is_final_task`, `is_required`.
- `field_training_task_submissions` unique on `(task_id, application_id)`.
- Student academic identity: `users.university_specialty_id` → `university_specialties` and optional canonical `users.specialty_id` → `specialties`.
- Opportunity eligibility already stores `university_specialty_id` + `canonical_specialty_id`.

## Runtime paths

| Concern | Current implementation |
|---|---|
| Create/update tasks | `fieldTraining.service.js` `createOpportunityTask` / `updateOpportunityTask` |
| Student list/submit | `listStudentOpportunityTasks`, `submitTaskFile` |
| Admin/instructor UI | `ManageTasksTab.jsx`, `AdminFieldTrainingTasksPage.jsx` |
| Progress | `fieldTraining.taskProgress.js` previously counted every `is_required` task on the opportunity |
| Official scoring | `qualification.buildRequiredTaskRows` + 20/20/40/20 policy |
| Eligibility | `workflow.calculateLegacyFieldTrainingEligibility` and official result overlay |
| Notifications | `notifyApprovedStudentsNewTask` previously notified every approved student |

## What this feature reuses

The existing task, submission, grading, attachment, and scoring engines remain the only task system. Assignment is a resolver layered on top of those rows.
