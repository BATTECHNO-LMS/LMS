# 07 — Localization and Visual Corrections

## Root cause of raw translation keys (D-12)

Field-training namespaces (`fieldTraining`, `fieldTrainingReports`, `fieldTrainingEvaluation`) are lazy. Only the hub requested them, without waiting, and react-i18next does not re-render on late bundle registration. Every other reviewer page rendered raw keys (`opportunity.mode`, `common.unavailable`, `opportunity.specialties`, `filters.allTrainingStatuses`).

Fix: `FieldTrainingReportsNsOutlet` (wraps `I18nNamespaceGate`, the same mechanism `SuperAdminFieldTrainingRoute` already uses) around the reviewer dashboard + field-training routes and the `/academic/field-training/*` routes.

## Corrections

| ID | Defect | Fix |
|---|---|---|
| D-09 | Student report crashed ("Something went wrong", `ReferenceError: tab is not defined`) | Tab state restored |
| D-10 | Mojibake separator `ØŒ ` | Locale-aware separator |
| D-11 | Student report raw account status / mode / statuses / knowledge level / eligibility | Labels via `common.status.*` and `fieldTraining.*` |
| D-13 | Raw enums on hub, filters, university report, opportunity cards and detail | `useFtReportLabels()` |
| D-14 | Hard-coded Arabic «غير متوفر» and «من … إلى» in English UI; `toLocaleDateString()` without locale | `fieldTrainingReports:common.unavailable`; `formatFtDateRange(start, end, lng)` (Arabic default unchanged for other callers); explicit date locale |
| D-15 | Raw evaluation report status | New keys `fieldTrainingEvaluation:reportStatus.*` (AR + EN) |
| D-16 | Opportunity links opened the admin shell (`/academic/*`, AdminLayout) | Reviewer routes inside `ReviewerLayout` |
| D-18 | Dashboard placeholder "—" cards, missing key | See 04 |
| D-22 | Opportunities card used the "students only" hint | Scope hint |

New keys were added to both `ar` and `en` (`dashboard.reviewer.*`, `fieldTrainingEvaluation.reportStatus.*`); key sets remain symmetric.

## Browser verification

Automated detector (`qa/reviewer-audit/walkthrough.cjs`) checks raw UUIDs, `undefined`/`NaN`/`null` text, `[object Object]`, mojibake, raw enums, raw i18n keys and horizontal overflow.

| Pass | Routes | Raw findings | Horizontal overflow |
|---|---|---|---|
| before-ar-1440 | 15 | 5 (+ student report crash) | 0 |
| after-ar-1440 | 18 | 0 | 0 |
| after-en-1440 | 18 | 0 | 0 |
| after-ar 375 / 430 / 768 / 1024 / 1920 | 9 each | 0 | 0 |
| after-en-375 | 9 | 0 | 0 |

`dir`/`lang` were `rtl`/`ar` and `ltr`/`en` on every route. Screenshots: `docs/reviewer-portal-audit/screenshots/<pass>/`.
