# 04 — Authenticated E2E coverage matrix (Phase 8A)

**Fixture mode:** synthetic localStorage token + mocked `/api/*`.  
**Claim boundary:** Does **not** prove real authentication persistence or database integration.

| Journey / module | Student | Admin | University | Institution | Trainer/Instructor | Reviewer | Evidence |
|------------------|---------|-------|------------|-------------|--------------------|----------|----------|
| Public landing | — | — | — | — | — | — | smoke + screenshots |
| Login / logout UI routes | mock | mock | route char. | route char. | route char. | route char. | unit + smoke |
| Registration / internship journey | unit presentation | — | — | — | — | — | FE unit |
| OTP / email verification | unit (BE delivery mocked) | — | — | — | — | — | BE email unit |
| MFA | unit FE/BE | unit | — | — | — | — | mfa.*.unit |
| Password recovery | BE unit mocked mail | — | — | — | — | — | auth.passwordReset.* |
| Session expiry / revocation | unit | unit | — | — | — | — | authSession.* |
| Student dashboard | **browser mock** | — | — | — | — | — | LCP+HAR+shot |
| Admin dashboard | — | **browser mock** | — | — | — | — | LCP+HAR+shot |
| University portal | — | nav unit | nav unit | denied FT for institution | — | — | productScope.nav |
| Institution portal | — | — | — | nav unit | — | — | productScope.nav |
| Trainer / instructor | — | — | — | — | role matrix unit | — | rolePermissions |
| FT opportunities | mock detail | mock manage | — | — | — | — | smoke |
| Applications / attendance / tasks | BE unit | BE unit | — | — | BE unit | — | FT unit suites |
| PRE / POST | UI+scoring unit | policy unit | — | — | — | — | scoring 20/20/40/20 |
| Evaluation templates | — | UI unit | — | — | UI unit | — | evaluation.ui |
| Recorded lectures | watch UI unit | admin UI unit | — | — | — | — | RL units |
| Training hours | BE unit (DB skip) | BE unit | — | — | — | — | completedHours |
| Completion eligibility / letters | — | PDF unit | — | — | — | academic isolation unit | letters suite |
| Notifications | mock empty | mock empty | — | — | — | — | SSE/poll unit |
| Reports / analytics | — | mock empty series | — | — | — | hub routes unit | smoke/manage |
| Cross-tenant denial | — | unit | unit | unit | — | — | authorization.phase2 |
| Real DB workflows | — | — | — | — | — | — | **Phase 8B** |

Isolated browser smoke: `admin_ft_manage` PASS, `student_ft_detail` PASS, `public_home` PASS (blocked production hosts = 0).
