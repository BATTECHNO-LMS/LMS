# 06 — Real database integration results

Suite: `qa/phase-08b/scripts/integration-core.cjs` → **11/11 PASS**.

| Area | Result |
|------|--------|
| completed_hours column + default | PASS |
| Persist hours update | PASS |
| Password hash verify | PASS |
| help_categories after enum map | PASS |
| Cross-tenant university filter | PASS |
| Null scope fail-closed | PASS |
| Global admin flag | PASS |
| Student uni isolation query | PASS |
| Transaction rollback | PASS |
| Unique email constraint | PASS |

No repository mocks in these tests — Prisma against disposable PostgreSQL only.
