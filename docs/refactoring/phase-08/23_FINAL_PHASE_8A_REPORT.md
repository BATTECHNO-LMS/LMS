# 23 — Final Phase 8A report

## EPROJECTO ARCHITECTURE RECOVERY — PHASE 8A

**Phase 8A status: PARTIAL**  
**Readiness decision: READY_FOR_PHASE_8B**

Phase 8A does **not** establish production readiness. Remaining Critical items require disposable Postgres (8B) and/or Flutter SDK for mobile.

---

### Gate 1 — Candidate version

| Item | Value |
|------|-------|
| HEAD | `30e78ee99ed37fb4f02e074da44d20e99be0ba53` |
| Dirty paths (Gate 1 inventory) | ~155 |
| Git commit/push | **NOT performed** |
| Dist SHA256 inventory | `manifests/dist-sha256.txt` (575 files) |
| Rollback | Prior phase rollback-snapshots retained; working tree preserved |

### Gate 2 — Isolation

Negative control **4/4 PASS**. Synthetic DB URL; Neon TCP blocked; dotenv skipped. No production credentials used in tests.

### Gate 3 — Historical failures

All four remediated (see `03_GATE3_FAILURE_REMEDIATION.md`).

| Suite | Result |
|-------|--------|
| Backend unit (isolated) | **1400 pass / 0 fail / 3 skip** |
| Frontend unit | **252 pass / 0 fail** |

Skips: completed_hours live DB; help categories DB fixtures; health/ready when DATABASE_URL already set by harness.

### Gate 4 — Authenticated E2E

Coverage matrix: `04_E2E_COVERAGE_MATRIX.md`.  
Isolated smoke: admin FT manage / student FT / public home **PASS** (0 production host hits).  
**Not claimed:** real auth persistence or DB integration.

### Gate 5 — Business invariants

FIXED_COMPONENTS **20 / 20 / 40 / 20 = 100**; PRE diagnostic-only — characterization + scoring units **PASS**.

### Gate 6 — Security / tenant

Phase 2 authorization hardening + scope units **PASS** (cross-tenant denial, empty scope fail-closed, uploads block). Live multi-tenant E2E → **Phase 8B**. No confirmed cross-tenant leak in unit evidence.

### Gate 7 — Network

Measured mock-API browser requests (median): student dashboard **27**, admin **19**, student FT **28**.  
Sanitized HAR: 28 files under `har/`.  
502/503/504 mock probe: statuses echoed; page body retained.  
**P8A-NET-001:** exceeds Phase 6 initial soft ceilings (12/14).  
Client retry/SSE/cache units **PASS**. Simulated recovery ≠ production upstream fix.

### Gate 8 — Service compatibility

Facades export intact (`manifests/service-exports.json.txt`). Checksums differ from monolithic 5B snapshots (expected after extraction). Behavioral evidence = green unit suites, not “moved code” alone.

### Gate 9 — Visual / responsive

**92 screenshots** — routes × AR/EN × 375/430/768/1024/1440/1920.  
Current validation only; historical visual parity **not** claimed.

### Gate 10 — Browser performance (laboratory)

| Route | Median LCP ms | Median CLS | Median FCP ms | Median API |
|-------|---------------|------------|---------------|------------|
| public_home | 1060 | 0.0049 | 172 | 2 |
| student_dashboard | 928 | 0.209 | 148 | 27 |
| admin_dashboard | 868 | 0.00006 | 152 | 19 |
| student_ft | 912 | 0.021 | 156 | 28 |

n=5 each. React commit counts **NOT_INSTRUMENTED** in production build. **Not field INP.**

### Gate 11 — Original vs optimized

Current: initial JS graph ~**535–548 KB** raw / ~**164–168 KB** gzip; CSS ~**220–226 KB**; landing SVG total **327.3 KB**; budgets **PASS**.  
Historical original sizes cited in `18_ORIGINAL_VS_REFACTORED_COMPARISON.md` without fabricating missing timing baselines.

### Gate 12 — Backend runtime

`require_app` **922.71 ms**; idle RSS **173.65 MB**; event-loop p95 **0.081 ms**; concurrency 1/10/25/50 RPS **274 / 1106 / 2797 / 4571** (errors 0); Excel median **8.34 ms**. DB latency excluded. Not production capacity.

### Gate 13 — Flutter

**MOBILE_RUNTIME_NOT_TESTED** — `flutter` CLI not on PATH. App sources present under `mobile/battechno_lms_app`. No production mobile release modified.

### Gate 14 — Clean build

Frontend production build **PASS**; bundle + asset budgets **PASS**; backend syntax checks on key services **PASS**; Dockerfiles present; secret/mock-auth scan of src/dist: no Neon/live-key hits in application source paths scanned.

### Gate 15 — Defect closure

Authoritative registers: `01_CONSOLIDATED_VALIDATION_REGISTER.md`, `20_RELEASE_BLOCKER_REGISTER.md`.

---

## Decisions (exact)

```
PHASE_8A_STATUS: PARTIAL
READINESS: READY_FOR_PHASE_8B
```

**Why PARTIAL:** Critical real-DB auth/tenant E2E and Flutter runtime remain incomplete by environment/policy; soft network/CLS findings open.  
**Why READY_FOR_PHASE_8B:** Local application unit failures cleared; isolation proven; mandatory lab LCP/HAR/screenshots/benches executed; remaining Critical gates explicitly require owner-authorized disposable PostgreSQL (and Flutter SDK for mobile).

**Absolute restrictions honored:** no real DB/prod access, no deploy, no schema change, no commit/push, no automatic Phase 8B start.
