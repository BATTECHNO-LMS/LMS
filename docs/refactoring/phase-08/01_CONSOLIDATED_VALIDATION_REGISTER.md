# 01 — Consolidated validation register (Phase 8A)

**Candidate HEAD:** `30e78ee99ed37fb4f02e074da44d20e99be0ba53`  
**Working tree:** dirty (~155 paths at Gate 1; owner + Phases 0–7/5B + Phase 8A test fixes). No commit performed.  
**Isolation:** `EPROJECTO_ISOLATED_TEST=1` + `preloadIsolatedEnv` + network guard. Negative control **PASS** (4/4).

| ID | Origin | Issue | Severity | Phase 8A result | Evidence | Release blocker |
|----|--------|-------|----------|-----------------|----------|-----------------|
| P4-FE1 | 4 | FE evaluation UI file-input assert | Low | **FIXED** | `fieldTrainingEvaluation.ui.test.js` pass | No |
| P5-BE3a | 5 | `baselineManifest` pendingAfterCutoff drift | Med | **FIXED** | unit pass | No |
| P5-BE3b | 5 | `completedHours` DB probe under isolation | Med | **FIXED** (skip under synthetic URL) | unit skip documented | Phase 8B for real column check |
| P5-BE3c | 5 | Letter PDF Arabic extract `/عاصم/` | Med | **FIXED** (bidi-tolerant) | PDF identity isolation pass | No |
| P5-ISO | 5 | Real DB NOT_TESTED | Critical | Deferred by design | isolation harness | **Yes — Phase 8B** |
| P4-LCP / P7-LCP | 4/7 | LCP/CLS NOT_MEASURED | High | **MEASURED** | `manifests/browser-lcp-remeasure.json` | No for local claim |
| P6-HAR | 6 | Authenticated dashboard HAR | High | **MEASURED** (mock API) | `har/*.json` + browser-performance | Partial — not production upstream |
| P6-CACHE | 6 | Account-switch races | High | Unit + mock browser | network unit suite | Prefer 8B interactive |
| P6-SSE | 6 | Live SSE under auth | Med | Unit lifecycle PASS | `sseLifecycle.unit.test.js` | Partial |
| SEC-AUTH | all | Full auth/OTP/MFA E2E | Critical | Synthetic routes only | smoke + fixtures | **Yes — Phase 8B** |
| TENANT | all | Cross-tenant E2E | Critical | Unit hardening PASS; no live DB | `authorization.phase2.*` | **Yes — Phase 8B** |
| MOBILE | all | Flutter runtime | High | **MOBILE_RUNTIME_NOT_TESTED** | Flutter CLI absent | **Yes** for mobile release |
| P2-VIS / P7-SHOTS | 2/7 | Visual matrix | Med/High | **CAPTURED** | 92 screenshots | Current visual validation ≠ historical parity |
| P8A-NET-001 | 8A | Dashboard API fan-out vs Phase 6 ceilings | Med | Open | student 27 / admin 19 API calls @1440 | Investigate; not unit-fail |
| P8A-CLS-001 | 8A | Student dashboard CLS median ≈0.21 | Med | Open | LCP remasure | Soft UX; not scoring defect |

## Gate summary

| Gate | Status | Notes |
|------|--------|-------|
| 1 Candidate version | PASS | HEAD + inventory + dist SHA256 |
| 2 Isolation | PASS | Negative control + synthetic DB |
| 3 Historical failures | PASS | 4/4 remediated; BE 1400/0/3skip; FE 252/0 |
| 4 Auth E2E | PARTIAL | Mock fixtures; coverage matrix below |
| 5 Business invariants | PASS (unit) | 20/20/40/20 + PRE excluded |
| 6 Security/tenant | PARTIAL | Unit denial PASS; live DB tenant E2E → 8B |
| 7 Network | PARTIAL | Measured mock HAR; 502/503/504 probe |
| 8 Service compatibility | PASS (characterization) | Exports + unit; checksums ≠ monolithic snapshots (expected after extract) |
| 9 Visual/responsive | PASS (current) | 6 viewports × AR/EN; not historical baseline parity |
| 10 Browser performance | PASS (lab) | LCP/CLS/FCP/DOM/API/bytes measured; **not field INP** |
| 11 Original vs optimized | PARTIAL | Current bundles measured; historical sizes cited separately |
| 12 Backend benches | PASS | Startup/RPS/P95/Excel measured under isolation |
| 13 Flutter | **MOBILE_RUNTIME_NOT_TESTED** | SDK not on PATH |
| 14 Clean build | PASS | FE build + budgets + syntax |
| 15 Defect closure | PASS (register) | See `20_RELEASE_BLOCKER_REGISTER.md` |
