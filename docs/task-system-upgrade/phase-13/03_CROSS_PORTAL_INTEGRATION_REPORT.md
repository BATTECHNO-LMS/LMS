# Cross-Portal Integration Report

Verified across existing EPROJECTO V1 portals without granting new privileges:

- **Super Administrator / Administrator (`/admin/field-training/*`)**: Full scoped access to task assignment matrix, task library, learning paths, rubrics, analytics, early warnings, team projects, academic integrity, skills catalog, and career portfolio review. Verified in English LTR at 1440px and 390px mobile.
- **University Administrator**: University-scoped isolation enforced via `fieldTraining.access.js`. Cross-university task/portfolio requests returned `403` (`FIELD_TRAINING_UNIVERSITY_FORBIDDEN`).
- **Instructor (`/instructor/field-training/*`)**: Opportunity-scoped management for tasks, grading, team projects, integrity review, skills evidence, and analytics.
- **Reviewer / Academic (`/academic/field-training/*`)**: Read-only access to task analytics, skills, team projects, integrity reports, and career portfolio lists. Mutation attempts (e.g., `POST /api/v1/academic/field-training/task-analytics/warnings/evaluate`) returned `403` (`REVIEWER_READ_ONLY`).
- **Student (`/student/field-training/*`)**: Personalized task list, learning path progression, typed submissions, team workspace (own active team only), integrity declarations, skills matrix, eligibility breakdown, and private-by-default career portfolio. Admin analytics requests returned `403`.
- **Institution Administrator / Trainee**: Field Training remains university-portal only (`requireOrganizationType('UNIVERSITY')`), preserving existing product scope isolation.
