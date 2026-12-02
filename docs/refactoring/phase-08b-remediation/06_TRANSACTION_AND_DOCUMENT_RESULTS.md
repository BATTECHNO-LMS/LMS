# 06 — Transaction and document results

## Transactions (disposable PG)

| Case | Result | Evidence |
|------|--------|----------|
| Hours update transactional persist | PASS | integration-core |
| Controlled rollback — no partial hours write | PASS | integration-core |
| Unique email constraint | PASS | integration-core |
| Concurrent/duplicate apply | PASS 409 | FT extended |

## Documents

Completion-letter HTTP generate returned 404 while application remained below completion eligibility (PRE/POST/tasks/evaluation incomplete). No forged “letter PASS” claimed.

PDF/Excel report routes exercised for authorization reachability; comprehensive report returned 404 for incomplete synthetic lifecycle. Arabic visual inspection of issued letters: **NOT COMPLETED** this cycle.

**Status: PARTIAL** — transaction integrity verified; document generation blocked by incomplete scoring components (correct fail-closed behavior).
