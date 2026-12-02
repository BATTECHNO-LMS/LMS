# Phase 8 — Consolidated unresolved validation register

| ID | Origin | Issue | Severity | Evidence missing | Required test | Release blocker |
|----|--------|-------|----------|------------------|---------------|-----------------|
| P2-VIS | 2 | Full visual/RTL/responsive matrix | High | Screenshots | Playwright visual | Yes if UI risk |
| P2-PROF | 2 | React Profiler timings | Med | Profiles | Profiler session | No |
| P3-CSS | 3 | Student portal FT CSS always on layout | Low | Accept or defer load | Manual | No |
| P4-LCP | 4/7 | LCP/CLS numeric | High | CDP/Lighthouse | Perf traces | Yes for perf claim |
| P4-FE1 | 4 | fieldTrainingEvaluation.ui file input | Low | Fix assert or UI | Unit | No |
| P5-ISO | 5 | Real DB NOT_TESTED | Critical | Isolated Postgres | Integration | **Yes** |
| P5-BE3 | 5 | 3 backend PRE_EXISTING fails | High | Investigation | Unit/integration | Yes if real defects |
| P5B-USERS | 5B | users/help not split | Low | Characterization | — | No |
| P6-HAR | 6 | Authenticated dashboard request HAR | High | Browser network | Mock API + browser | Yes for network claim |
| P6-CACHE | 6 | Interactive account-switch races | High | Delayed responses | Browser | Yes |
| P6-SSE | 6 | Live SSE cleanup under auth | Med | Runtime | Browser | Partial |
| P7-LCP | 7 | LCP/CLS not measured | High | Traces | Perf | Yes for asset perf claim |
| P7-SHOTS | 7 | Full visual matrix | Med | Screenshots | Visual | Prefer yes |
| SEC-AUTH | all | Full auth/OTP/MFA E2E | Critical | E2E | Isolated | **Yes** |
| MOBILE | all | Flutter runtime | High | Device/emulator | Mobile | **Yes** for mobile release |
| TENANT | all | Cross-tenant denial E2E | Critical | Synthetic multi-tenant | API+UI | **Yes** |

**Rule:** Phase 7 does not authorize production deployment. Phase 8 must clear Critical blockers with evidence.
