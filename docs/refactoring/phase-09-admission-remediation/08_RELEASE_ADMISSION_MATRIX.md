# 08 — Release admission matrix

| Gate | Status | Evidence | Owner action required |
|---|---|---|---|
| Frontend tests | **PASS** 252/252 | `evidence/frontend-unit2.log` | None |
| Backend tests | **PASS** (prior 8C + isolation unit) | 8C evidence; isolation unit this session | None for re-run of full suite if tree unchanged beyond CMS/mobile |
| PostgreSQL integration | **PASS** (prior + CMS 8/8) | CMS manifests; prior 8C | None for disposable |
| Authentication | **PASS** | API smoke login/me | None |
| Tenant isolation | **PASS** (prior executed matrix) | Phase 8C/8B-R | None |
| Field Training 31/31 | **PASS** (prior) | Phase 8C | None |
| Browser E2E 9/9 | **PASS** (prior) | Phase 8C | None |
| Android APK | **PASS** | build log + SHA256 | None |
| Android emulator | **PASS** | `emulator-5554 device` | None |
| Android runtime | **PARTIAL** | startup + login UI; authenticated UI matrix incomplete | Accept scoped exception **or** authorize integration_test follow-up |
| P8B-SCHEMA-001 | **FIXED — owner ack missing** | this folder `/04_…` | **Approve mapping statement** |
| CMS-SCHEMA-DRIFT | **REMEDIATED locally; prod physical pending** | `/05_…`, `/06_…` | **Authorize physical SQL for prod** (or reject deploy) |
| Final build (FE) | Not re-run this session after mobile/CMS only | prior 8C budgets | Optional re-run before Phase 9 cutover |
| Final checksums | **PASS** (generated) | `/07_…` | None |
| Production migration checkpoint | Pending Phase 9 preflight | — | Phase 9 Batch B (not this task) |
