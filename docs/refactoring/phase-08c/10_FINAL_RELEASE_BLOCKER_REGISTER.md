# 10 — Final release blocker register

| ID | Status | Evidence | Remaining risk | Release impact |
|----|--------|----------|----------------|----------------|
| P5-ISO | **CLOSED** | negctrl 9/9; marker; loopback PG | N/A prod | Local OK |
| SEC-AUTH | **CLOSED** (8B-R + reused) | core-runner / OTP sink | Broader UI OTP browser path residual | Cleared on disposable PG |
| TENANT-E2E | **CLOSED** (8B-R + integration-core) | no exposure in matrix | Deep institution residual | Cleared for executed |
| FT-LIFECYCLE | **CLOSED** | terminal 31/31; letter PDF | Eval template file missing in seed | Critical workflow cleared |
| MOBILE | **OPEN / BLOCKED** | SDK+JDK+AVD ready; APK Gradle fail; emulator not online | Prod mobile clients untested | High — separate from web |
| P8A-NET-001 | **CLOSED** | real initial **11**; inventory | Chrome retries under CMS drift | Med UX cleared |
| P8A-CLS-001 | **CLOSED** | median **0.00495** | — | Cleared |
| P8B-SCHEMA-001 | **FIXED + OWNER REVIEW** | mapping-only evidence | Needs owner ack | High until reviewed |
| DOCKER-HOST | **MITIGATED** | embedded PG | Deploy path differs | Med ops |
| UPGRADE-PATH | **CLOSED synthetic** | 8B-R 40→68 | Exact prod checkpoint unknown | Deploy gate |
| FINAL-BUILD | **CLOSED** | fresh dist + sha256 + budgets | Prisma generate EPERM transient | Required artifacts present |
| CMS-SCHEMA-DRIFT | **OPEN** | P2022 on announcements/guides/popups columns | Chrome endpoints error | Med — reconcile client/DB before prod |

No critical issue downgraded to obtain PASS.
