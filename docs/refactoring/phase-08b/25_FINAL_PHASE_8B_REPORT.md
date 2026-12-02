# 25 — Final Phase 8B report

## EPROJECTO ARCHITECTURE RECOVERY — PHASE 8B

**Status:** PARTIAL

### Candidate

- HEAD: `30e78ee99ed37fb4f02e074da44d20e99be0ba53`
- Effective source snapshot: HEAD + dirty working tree (~157 paths) including Phase 8B schema map + CLS skeleton fix + qa/phase-08b tooling
- Owner changes preserved: YES
- Rollback available: YES (phase rollback-snapshots + git; disposable DB separate)
- Final build checksums: Phase 8A `dist-sha256.txt` pre-CLS-rebuild; frontend units revalidated after CLS edit (production rebuild recommended before Phase 9)

### Test infrastructure

- PostgreSQL version: **16.16** (embedded-postgres)
- Docker container: **UNAVAILABLE** (substituted embedded PG on 127.0.0.1:55432)
- Dedicated database: `eprojecto_phase8b_test`
- Synthetic data only: YES
- Network isolation: fail-closed guard + loopback bind; Docker network N/A
- Negative controls: **9/9 PASS**
- Production database access: **NO**

### Database integration

- Fresh installation: **PASS** (68 migrations)
- Upgrade-path validation: **NOT_TESTED**
- Migration count: 68
- Migration failures: 0
- Prisma integration: **11/11 PASS**
- Constraints: unique email PASS
- Transactions: rollback PASS
- Previously skipped database tests: covered via integration-core / help create / health ready
- completed_hours validation: **PASS**

### Authentication

- Registration: PARTIAL (seeded users; live register+OTP sink incomplete)
- Login: **PASS** (student)
- OTP persistence: PARTIAL
- Email verification: PARTIAL (no Mailpit/Docker)
- MFA: **PASS** enroll→session (admin B)
- Password recovery: NOT fully E2E'd in 8B
- Session revocation/logout: **PASS** logout
- Restricted accounts: **PASS** (403)

### Tenant security

- University isolation: **PASS** (Prisma + HTTP denials)
- Institution isolation: PARTIAL (seeded; deep portal matrix incomplete)
- Cross-tenant reads: **DENIED** in tested routes
- Cross-tenant writes: covered at filter layer; full mutation matrix PARTIAL
- Cross-tenant documents: PARTIAL
- Null scope handling: **PASS**
- Explicit global administration: **PASS** (isGlobal)
- Confirmed data leakage: **NONE observed**

### Field Training

- Complete workflow: **PARTIAL**
- Opportunities/applications: seeded + access denial tested
- Attendance/tasks/PRE/POST/eval/letters: not full HTTP lifecycle
- Scoring: unit policy PASS
- Training hours: DB PASS
- Recorded lectures: PARTIAL

### Network and layout stability

- Student/admin/FT request counts: Phase 8A baselines 27/19/28; real-API remeasure PENDING
- P8A-NET-001 status: **OPEN (partially justified)**
- Student dashboard CLS before: ~0.209; after fix: **remeasure PENDING**
- P8A-CLS-001 status: **code fix landed**
- SSE/cache/retry: prior unit PASS; live persistence refresh PARTIAL

### Flutter

- SDK version: unavailable
- Dedicated emulator: no
- Application build / runtime: **MOBILE_RUNTIME_NOT_TESTED**
- Android/iOS validation: NOT_TESTED
- Remaining mobile blockers: SDK + emulator environment

### Performance

- Initial JS/CSS: see Phase 8A (~535–548 KB JS graph; ~225 KB CSS)
- LCP/CLS by route: Phase 8A lab numbers; 8B real-API browser PENDING
- Backend startup / RPS: Phase 8A isolated benches (no DB); not production capacity

### Final tests

- Frontend: **252 / 0 / 0**
- Isolated backend: **1400 / 0 / 3**
- Real DB integration: **11 / 0 / 0**
- Authentication E2E: PASS (student) + MFA enroll PASS
- Tenant E2E: PASS for executed cases
- Browser E2E (full UI): PARTIAL
- Mobile tests: NOT_TESTED
- Production build budgets: Phase 8A PASS; rebuild after CLS advised
- New regressions: none in unit suites
- Remaining critical failures: environment + incomplete lifecycle/OTP/mobile/NET/CLS remeasure

### Safety

- Production database accessed: **NO**
- Production API accessed: **NO**
- Production modified: **NO**
- Production migrations executed: **NO**
- Unauthorized schema changes: **NO** (enum @@map only; aligned to existing SQL)
- Real emails sent: **NO**
- Real notifications sent: **NO**
- Private user data used: **NO**
- Git commits created: **NO**
- Git push performed: **NO**
- Deployment performed: **NO**

### Remaining blockers

See `22_FINAL_RELEASE_BLOCKER_REGISTER.md`.

### Final readiness decision

```
REQUIRES_ADDITIONAL_REMEDIATION
```

Phase 8B is **not** production authorization. Complete FT lifecycle, OTP email sink, Flutter runtime (if in release scope), CLS remeasure, and NET budget closure before Phase 9 owner approval.
