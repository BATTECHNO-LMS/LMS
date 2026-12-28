# Security and Privacy Certification

Authorized local security testing executed against isolated backend (`127.0.0.1:4000`, `lms_v1_spec_tasks`) and PostgreSQL integration suite (`lms_v1_spec_tasks_it`).

## Verified Controls

- **Unauthenticated access**: `GET /api/v1/student/field-training/career-portfolio` -> `401`.
- **Role restrictions**: Student calling `GET /api/v1/admin/field-training/task-analytics` -> `403`.
- **Reviewer read-only**: Reviewer calling `POST /api/v1/academic/field-training/task-analytics/warnings/evaluate` -> `403` (`REVIEWER_READ_ONLY`).
- **Cross-tenant university isolation**: Other-university admin calling `GET /api/v1/admin/field-training/fb3849d0-69a8-4d27-9cf6-739552ffec7b/tasks` -> `403`; other-university admin requesting CS career portfolio -> `403` (`FIELD_TRAINING_UNIVERSITY_FORBIDDEN`).
- **Team isolation**: Non-member student requesting team workspace -> `403`; student workspace omits `eligible_students` and teammate `email` fields.
- **Model-answer & private-test confidentiality**: `GET /api/v1/student/field-training/:id/tasks` returned `200` with `cs_tasks_confidential_leak: false`. Rubric and code-assessment integration tests verified private materials are stripped.
- **Portfolio privacy**: Private by default; public share links send `noindex,nofollow`, strip private grades/identifiers, and return `404` after revocation.
- **Unresolved critical security defects**: **0**.
