# 13 — Authorization and Security Results

Local evidence:

- Unauthenticated cohort PATCH returned 401 and did not change capacity.
- Trainee GET activity returned 403.
- Capacity PATCH persisted on the disposable local database.
- New write routes use `orgAdmin` plus service-level `requireCourseAdmin`.
- Activity listing is `courseAdmin` and additionally denies trainer-only and trainee roles.

Not fully executed in this pass: cross-institution live matrix, unauthorized grade-change browser suite, production authorization tests.

Frontend hiding is not treated as authorization.
