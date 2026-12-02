# Field Training evaluation refactoring

## Size

| | Before (Phase 5 start) | After |
|--|------------------------:|------:|
| `fieldTrainingEvaluation.service.js` | ~144 KB / ~3489 LOC | ~136 KB / ~3354 LOC |
| Helpers module | — | ~5.9 KB / 176 LOC |

## Extracted

`fieldTrainingEvaluation.service.helpers.js`: `sha256Buffer`, opportunity university resolvers, template usability/fidelity helpers, `remapSchemaMismatch`, `mapPolicyRow`, `mapTemplateRow`, `mapRatingRow`.

## Already extracted (pre-Phase 5, preserved)

scoring, access, payload, comments, docx, pdf, zip, readiness, bulkRating, constants, validation, etc.

## Public exports

Unchanged facade `module.exports` list (templates, generation, reports, ratings, …).

## Scoring

Canonical FIXED_COMPONENTS 20/20/40/20 preserved — see characterization tests. PRE excluded; hours not in score.