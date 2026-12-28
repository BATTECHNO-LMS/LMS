# Security and authorization tests

Isolated databases:

- E2E / local app: `lms_v1_spec_tasks` on `127.0.0.1`
- Integration tests: `lms_v1_spec_tasks_it` on `127.0.0.1`

Guards:

- Seed refuses non-local hosts, Neon, and any database other than the two local spec-tasks databases.
- Integration preload requires `NODE_ENV=test`, `ALLOW_TEST_DB_WRITES=true`, and a `TEST_DATABASE_URL` isolated from the app URL.
- Production Neon was not used.

## Results

| Check | Result |
|---|---|
| CS student submit of AI-only task | 403 `TASK_NOT_APPLICABLE` |
| Student cannot call admin preview | 401/403 |
| Other-university admin cannot create a task on university A opportunity | denied (`CROSS_SCOPE_ACCESS_DENIED`) |
| Reviewer without university assignment | previously `UNIVERSITY_REQUIRED` |
| Reviewer without supervisor assignment | previously `FIELD_TRAINING_SUPERVISOR_FORBIDDEN` |
| Reviewer after local university + supervisor assignment | report allowed; CS personalized list matched |
| Unrelated specialization student list | specialized tasks hidden |

Notifications for the cyber lab were delivered to cybersecurity, AI (optional), and the unmapped fail-closed student. Computer Science and IT were not notified.

Development used local notification rows only. No real email/SMS delivery was enabled.
