# Phase 09 — Advanced task analytics and explainable early warning

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

Phase 01–08 engines were re-verified before this phase. Official Field Training scoring remains Attendance 20 / POST 20 / Tasks 40 / Professional Behavior 20. PRE stays diagnostic.

## Canonical dependencies

Analytics resolves applicability with `resolveTaskAssignment` through the existing assignment service. Pass, fail, and published scores still come from human review fields `review_status`, `manual_score`, and `max_score`. Competency gaps read current `FT_COMPETENCY_V1` snapshots. Learning-path milestones reuse published path stages.

## Analytics center

Authorized administrators, instructors, and academic reviewers can open the task analytics center. The server returns live metrics, metric definitions, denominators, paginated assignment instances, query count, and duration.

Successful empty authorized scopes may return zero counts. Failed requests surface an error. The UI clears previous metrics instead of displaying a failed request as zero. Averages and completion rates are null when their denominator is zero.

Unique students and assignment instances are reported separately.

## Metric definitions

| Metric | Meaning | Denominator |
|---|---|---|
| Unique students | Distinct approved students with at least one applicable instance after filters | Students |
| Total applicable assignments | Instances whose effective requirement is MANDATORY or OPTIONAL | Assignment instances |
| Mandatory assignments | Applicable instances with effective requirement MANDATORY | Assignment instances |
| Optional assignments | Applicable instances with effective requirement OPTIONAL | Assignment instances |
| Submitted tasks | Instances with a non-draft submission | Assignment instances |
| Awaiting grading | Submitted instances in pending, submitted, or under_review | Assignment instances |
| Passed tasks | Approved or graded, and meeting the task threshold when both a numeric score and threshold exist | Assignment instances |
| Failed tasks | Rejected, or accepted with a numeric score below the configured threshold | Assignment instances |
| Overdue mandatory tasks | Mandatory instances whose due date is before the as-of date and that are not passed | Mandatory assignment instances |
| Resubmissions | Instances with more than one recorded attempt | Assignment instances |
| Average task scores | Mean normalized published score | Instances with a numeric published score; null if none |
| Average grading turnaround | Mean hours from submitted_at to reviewed_at | Reviewed instances with both timestamps; null if none |
| Completion rate | Passed mandatory instances / mandatory instances | Mandatory assignment instances; optional tasks excluded; null if none |
| Milestone delays | Student-milestone pairs still incomplete after the configured delay | Student-milestone pairs |
| Competency gaps | Current mandatory snapshots at NOT_ASSESSED or DEVELOPING | Current mandatory snapshots |

Date-range filters keep an instance when its due date or submission date falls in range. Unsubmitted instances with an in-range due date remain visible.

## Filters

University, faculty, specialization, institution, training opportunity, cohort, instructor, student, task category, assignment type, difficulty, status, and date range are applied on the server. Aggregation and pagination stay server-side.

University staff see only students from their own university. Instructors see assigned opportunities. Students cannot open the analytics APIs.

## Early warning

Configurable indicators:

- Multiple overdue mandatory tasks
- Repeated failed attempts
- Extended inactivity
- Delayed milestones
- Approaching training deadline
- Missing required assessments
- Significant gap in required training progress

Optional tasks do not trigger mandatory-completion warnings. Each warning stores the triggering conditions and supporting records. Warnings do not use protected personal characteristics and do not change grades, access, or completion.

## Intervention and notifications

Authorized staff can acknowledge a warning, add a support note, assign follow-up, contact the student through the existing in-app notification channel, resolve, and reopen. Every action is stored in warning history.

Reminder frequency, escalation window, and recipient roles are configurable. Notifications reuse `createNotificationForUser` and a dedupe log. Local and test runs use a local sink.

## Out of scope

Warnings do not punish students. Production migration, real academic content, commit, push, and deploy were not performed. TASK-V1-10 was not started.
