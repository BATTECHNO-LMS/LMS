# Legacy Data Compatibility Report

Verified on isolated local PostgreSQL databases (`lms_v1_p13_preupgrade` and `lms_v1_p13_upgraded`) using `backend/scripts/phase13-migrate-certify.js` and recorded in `migration-certification-raw.json`.

## Preserved Records

- Legacy task ID `55555555-5555-4555-8555-555555555555` (`Legacy Required Task`, `is_required: true`) preserved intact and defaulted to `assignment_mode = ALL_SPECIALIZATIONS`.
- Legacy submission ID `66666666-6666-4666-8666-666666666666` (`manual_score: 86`, `max_score: 100`, `review_status: 'graded'`, `solution_notes: 'legacy submission'`) preserved without recalculation.
- Issued completion letter ID `77777777-7777-4777-8777-777777777777` (`letter_no: 'P13-LEGACY-LETTER'`, `verification_code: 'P13LEGACYVERIFY'`, `status: 'issued'`) preserved intact.
- Completed training hours (`completed_training_hours: 12`) preserved intact.
- Mixed legacy + new task records coexist on `lms_v1_p13_upgraded` with zero data loss (`"preserved": true`).
