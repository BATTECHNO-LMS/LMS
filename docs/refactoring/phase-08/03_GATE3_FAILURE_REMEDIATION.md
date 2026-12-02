# 03 — Gate 3 failure remediation

Historical: FE 251/1; BE 1398/3. Phase 8A target: zero unresolved application failures.

## 1) Frontend — field training evaluation UI

| | |
|--|--|
| **Test** | `evaluation template tab validation source` → `hides the native file chooser and keeps generate-missing in the incomplete section` |
| **Root cause** | Assert `doesNotMatch(/type="file"/)` outdated after Excel template upload added a hidden native input alongside DocxTemplateDropzone |
| **Files** | `frontend/tests/fieldTrainingEvaluation.ui.test.js`, `ManageEvaluationTemplateTab` (unchanged behavior) |
| **Expected** | DOCX via DocxTemplateDropzone; Excel may use hidden file input; generate-missing in incomplete section |
| **Actual (before)** | Fail: Excel `<input type="file">` present |
| **Correction** | Require DocxTemplateDropzone + `.docx` accept; allow `type="file"` + `hidden` + `.xlsx` |
| **Retest** | PASS (suite 11/11; full FE 252/0) |

## 2) Backend — baselineManifest pendingAfterCutoff

| | |
|--|--|
| **Test** | `repo v1 manifest validates against real files` (pendingAfterCutoff deepEqual) |
| **Root cause** | Disk gained `20261020140000_field_training_logbook_portfolio_notifications` and `20261020160000_field_training_phase3_qr_intervention_external` after cutoff; expected list stale |
| **Files** | `backend/tests/baselineManifest.test.js` |
| **Expected** | pendingAfterCutoff matches on-disk post-cutoff migrations; resolve list still length 27 |
| **Actual (before)** | deepEqual fail missing two ids |
| **Correction** | Append the two migration ids to expected array |
| **Retest** | PASS |

## 3) Backend — completed_training_hours DB probe

| | |
|--|--|
| **Test** | `database has completed_training_hours and legacy rows default to 0` |
| **Root cause** | Isolation preload injects never-connect `127.0.0.1:1` URL; Prisma attempted real I/O |
| **Files** | `backend/tests/fieldTraining.completedHours.regression.test.js` |
| **Expected** | Skip when no usable DB; never contact Neon |
| **Actual (before)** | Fail/timeout against synthetic URL |
| **Correction** | Skip when `EPROJECTO_ISOLATED_TEST=1` or never-connect URL pattern |
| **Retest** | skipped under isolation; live column → Phase 8B |
| **Policy** | Not an application defect; environment gate |

## 4) Backend — completion letter PDF Arabic signer

| | |
|--|--|
| **Test** | `completion letter PDF identity isolation` → signer `/عاصم/` |
| **Root cause** | pdf-parse yields BIDI-reordered Arabic (`مصاع`); HTML already embeds `عاصم القيسي`; university numbers remained correctly isolated |
| **Files** | `fieldTraining.completionLetters.supervisorExcel.unit.test.js` (+ letter HTML builder unchanged) |
| **Expected** | No identity mix; signer present |
| **Actual (before)** | Fail on `/عاصم/` despite BIDI form in extract |
| **Correction** | Accept `عاصم` or `مصاع` in extract; keep strict ID isolation |
| **Retest** | PASS |

## Suite totals after remediation (isolated)

- Backend `npm run test:unit`: **1400 pass / 0 fail / 3 skip**
- Frontend `npm run test:unit`: **252 pass / 0 fail**
