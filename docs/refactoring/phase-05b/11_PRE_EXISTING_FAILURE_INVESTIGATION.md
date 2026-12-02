# Pre-existing failure investigation

| Test | Classification | Notes |
|------|----------------|-------|
| baselineManifest — repo v1 manifest | PRE_EXISTING_CONFIRMED | Manifest/history drift |
| completedHours.regression — DB column | PRE_EXISTING / ENVIRONMENT | Needs real DB |
| completionLetters.supervisorExcel — Arabic عاصم | PRE_EXISTING_CONFIRMED | PDF/bidi glyph |
| Frontend fieldTrainingEvaluation.ui file input | PRE_EXISTING_CONFIRMED | DOCX vs file assert |

Phase 5B introduced one static-test path mismatch (task progress wiring); **fixed** by pointing characterization at applications.service without weakening the access-order invariant.
