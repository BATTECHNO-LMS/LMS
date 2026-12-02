# 06 — Field Training SCSS refactoring

## Approach

Did **not** mechanically split `_field-training.scss` (~9750 lines / 194.5 KB) by line count.

Created feature entry:

- `features/fieldTraining/styles/field-training.scss`
- `ensureFieldTrainingStyles.js`

Wired from: `StudentLayout`, `SuperAdminFieldTrainingRoute`, manage/reports/templates/instructor/external/QR/player pages, report banner/hub/comprehensive report.

## Compiled chunk

`field-training-*.css` — **194.54 KB / 30.29 gzip** (includes assessment-builder nested `@use` for FT assessment tabs).

## Shared foundation vs route split

| Layer | Status |
|-------|--------|
| Source file `_field-training.scss` | Intact (ownership comments already sectioned) |
| Global emission | **Removed** |
| Student portal | Loads via StudentLayout (popup requirement) |
| Admin non-FT routes | Do **not** load FT CSS |
| Public Home / Login | Do **not** load FT CSS |

Further section files (`admin-manage.scss`, etc.) deferred to avoid cascade regressions without full visual matrix.
