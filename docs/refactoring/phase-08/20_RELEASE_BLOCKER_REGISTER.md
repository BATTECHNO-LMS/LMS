# 20 — Release blocker register (Phase 8A)

## Critical blockers (production / full release)

| ID | Severity | Root cause | Affected | Correction in 8A | Verification | Remaining risk | Blocker? |
|----|----------|------------|----------|------------------|--------------|----------------|----------|
| P5-ISO | Critical | No disposable Postgres; Prisma I/O forbidden | Integration suites | Isolation harness preserved | Negative control PASS | Unverified schema/data paths | **Yes → Phase 8B** |
| SEC-AUTH | Critical | Real OTP/MFA/session persistence needs DB + mail sink | Auth module | Synthetic smoke only | Mock routes PASS | Real credential flows unproven | **Yes → Phase 8B** |
| TENANT-E2E | Critical | Cross-tenant denial needs multi-tenant DB fixtures | AuthZ services | Unit hardening PASS | `authorization.phase2.*` | Live leak undetected if regression | **Yes → Phase 8B** |
| MOBILE | High | Flutter SDK not installed on validation host | `mobile/battechno_lms_app` | None (no prod publish) | **MOBILE_RUNTIME_NOT_TESTED** | Mobile release risk | **Yes for mobile** |

## Resolved in Phase 8A (were historical fails)

| ID | Severity | Root cause | Files | Correction | Evidence |
|----|----------|------------|-------|------------|----------|
| P4-FE1 | Low | Stale assert banned all `type=file`; Excel input is intentional hidden | `frontend/tests/fieldTrainingEvaluation.ui.test.js`, `ManageEvaluationTemplateTab` | Assert DocxTemplateDropzone + allow hidden Excel | FE unit 252/0 |
| P5-BE3a | Med | Manifest expected `pendingAfterCutoff` missing two FT migrations | `backend/tests/baselineManifest.test.js` | Append expected ids | unit PASS |
| P5-BE3b | Med | Isolation synthetic DB URL made Prisma hang/fail | `fieldTraining.completedHours.regression.test.js` | Skip when isolated/never-connect URL | skipped under harness; real check → 8B |
| P5-BE3c | Med | pdf-parse Arabic BIDI (`عاصم`→`مصاع`) | `fieldTraining.completionLetters.supervisorExcel.unit.test.js` | Bidi-tolerant signer assert; IDs still strict | PDF isolation PASS |

## Open non-blocking / soft

| ID | Severity | Notes |
|----|----------|-------|
| P8A-NET-001 | Med | Student/admin dashboard mock API counts 27/19 exceed Phase 6 initial ceilings 12/14 |
| P8A-CLS-001 | Med | Student dashboard lab CLS median ≈0.21 |
| P3-CSS | Low | FT CSS always on student layout (from Phase 3) |
| P5B-USERS | Low | users/help not split |
| React profiler | Low | Production build not instrumented for commit counts |

## Distinctions

- **Verified fixes:** P4-FE1, P5-BE3a/c; BE/FE unit suites green.
- **Unresolved defects (application):** none confirmed beyond soft network/CLS findings.
- **Environment limitations:** no Flutter SDK; no disposable Postgres; no production access.
- **Deferred noncritical maintenance:** CSS always-on, users/help split.
- **Requires Phase 8B:** real DB integration, auth/OTP/MFA persistence, tenant E2E, completed_hours column live check.
