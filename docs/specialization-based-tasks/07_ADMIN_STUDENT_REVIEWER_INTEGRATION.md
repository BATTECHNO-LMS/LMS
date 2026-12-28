# Admin, student, reviewer, and university integration

## Admin / instructor

- Add/Edit task forms include **Task Scope & Target Specializations**.
- Preview uses the server resolver.
- Opportunity task list shows assignment mode, category, mandatory/optional counts, submitted, pending submission, pending correction, passed, failed, and completion percentage.
- Filters: assignment scope, category, mandatory/optional, specialization identifier.
- Student detail drawer shows personalized counts and authorized overrides with a reason.
- Task library page: `/admin/field-training/task-library`.

## Student portal

Personalized sections:

- Mandatory Tasks
- Optional Tasks
- Completed Tasks

`NOT_APPLICABLE` tasks are omitted. English UI now localizes submission/evaluation/timing labels and progress counts.

## University and reviewer

Academic student reports consume the personalized task list and the official result resolver.

Local verification for CS application `e2f7fc85-66a9-4f91-815e-ed6bff6f68b9`:

- University academic API and reviewer academic API both returned Common CV + Optional Workshop only.
- Progress `1 من 1`.
- Official task points `40`.
- Reviewer browser report showed the same CS progress after supervisor assignment.

Super admin is blocked from `/academic/...` by the existing role gate and uses `/admin/field-training/reports/...` instead.

## Reports

Student detailed reports now personalize tasks before progress, requirements, and task items. Excel/PDF consumers that read `report.tasks` and `application.task_progress` inherit that payload.
