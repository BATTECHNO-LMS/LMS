# 05 — Global CSS refactoring

## Removed from `app.scss`

- `pages/field-training`
- `components/training-evaluation`
- `components/training-reports`
- `pages/assessment-builder`
- `components/analytics-cards`
- `components/analytics-filters`
- `components/analytics-charts`
- `pages/analytics`

## Retained globally (intentional)

- Foundations, shared UI, layouts
- Auth / student / admin-pages / crud / instructor / reviewer / notifications / user-guide
- task-submission, trainee-assessment, assessment-ui, course-content (cross-portal training chrome)
- MFA + activity audit (authenticated chrome)

## Result (Vite)

| | Before | After |
|--|--------|-------|
| Global `index-*.css` | 432.94 / 67.62 | **225.52 / 36.80** |

Rollback copy: `rollback-snapshot/styles/app.scss`
