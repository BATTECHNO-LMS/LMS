# 07 — Duplicated code register

Do not merge in Phase 0.

| Functionality | Implementations | Canonical candidate | Risk |
|---------------|-----------------|---------------------|------|
| FT official score 20/20/40/20 | `fieldTraining.policy.service.js`, `qualification.js`, `qualification.service.js`, `officialResult.service.js` | **officialResult → policy → qualification** | High if merged wrong |
| Legacy eval weights 20/20/20/40 | `fieldTrainingEvaluation.constants.js`, `fieldTrainingEvaluation.scoring.js` | Keep as LEGACY_WEIGHTED | High |
| FT access checks | `fieldTraining.access.js`, `fieldTrainingEvaluation.access.js`, `fieldTrainingReport.access.js` | `fieldTraining.access.js` | Medium |
| Buttons | `Button.jsx`, `SubmitButton.jsx`, raw `btn` classes, landing CTA | `Button.jsx` + SCSS `btn` | Medium visual |
| Modals | `AppModal`, `ConfirmationModal`, `ConfirmDeleteModal`, CMS modal, auth status | `AppModal` / `ConfirmationModal` | Medium |
| Tables | `DataTable` vs many ad-hoc tables | `DataTable` | Medium |
| Pagination | no shared component; 5+ class prefixes | new shared pagination | Low |
| useCountUp | features/landing vs components/landing/motion | motion copy (used by landing) | Low |
| Excel generation | 9 backend `require('exceljs')` files | shared workbook helper | Medium |
| Auth API prefix | `/api/auth` vs `/api/v1/auth` | keep both | High if removed |
| Notification admin pages | 3 routes → one `NotificationRulesPage` | one route | Low |
| Instructor FT controller | reuses admin controller | document as shared | Medium |

## Intentional differences

- Training-program scoring (`trainingEvaluation.service.js`) is **not** Field Training 20/20/40/20.
- PRE assessment is diagnostic — do not fold into official FT total.
- Mutah Excel 98 templates are document fidelity, not the live qualification engine.
