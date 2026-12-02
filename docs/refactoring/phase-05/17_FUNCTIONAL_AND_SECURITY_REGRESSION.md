# Functional and security regression

## Isolated unit suite (`npm run test:unit`)

| Result | Count |
|--------|------:|
| Pass | 1398 |
| Fail | 3 |
| Skipped | 2 |
| Total | 1403 |

## Failure classification

| Failure | Class |
|---------|-------|
| `baselineManifest.test.js` — repo v1 manifest | PRE_EXISTING_CONFIRMED |
| `fieldTraining.completedHours.regression.test.js` — DB column check | PRE_EXISTING_CONFIRMED / ENVIRONMENT (needs real DB; not isolated) |
| `fieldTraining.completionLetters.supervisorExcel.unit.test.js` — Arabic `عاصم` | PRE_EXISTING_CONFIRMED |

## New Phase 5 tests

Isolation negative-control, lazy ExcelJS, FIXED_COMPONENTS 20/20/40/20 characterization — all PASS.

## New regressions

**None confirmed.**