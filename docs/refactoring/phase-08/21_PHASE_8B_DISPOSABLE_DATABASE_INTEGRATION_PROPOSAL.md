# 21 — Phase 8B disposable PostgreSQL integration proposal

**Status:** Proposal only. **Not authorized.** Phase 8A must not auto-start 8B.

## Goal

Prove real persistence, authorization, and workflow behavior against an **isolated disposable PostgreSQL** instance without touching Neon/production.

## Preconditions (owner must explicitly authorize)

1. Separate PostgreSQL (Docker recommended) on loopback only.
2. Fresh empty database; migrations applied from repo baseline + pendingAfterCutoff policy.
3. Synthetic seed users for ≥2 universities and ≥2 institutions.
4. Mail/notification sinks stubbed (no real SMTP/push).
5. Isolation flags retained; production `.env` never loaded.
6. No schema changes beyond applying existing migrations.
7. No git commit/push/deploy.

## Scope

| Area | Tests |
|------|-------|
| Auth | Register, OTP verify, login/logout, MFA enroll/challenge, password reset, session revoke/idle |
| Tenant | Cross-university read/write denial; null scope rejection; global admin allow |
| Field Training | Apply → attend → tasks → PRE/POST → hours → eligibility → letters |
| Recorded lectures | Watch heartbeat → attendance sync idempotency |
| completed_hours | Live column default 0 (un-skip regression) |
| Documents | PDF/Excel against real rows; R2 mocked or local filesystem stub |

## Explicitly out of scope

- Production cutover, Neon connection, real email, Flutter store publish.
- Business policy changes to 20/20/40/20 scoring.

## Exit criteria for 8B

- Integration suite green against disposable DB.
- Zero confirmed cross-tenant leaks.
- Auth persistence proven with synthetic users (not mock localStorage alone).
- Owner sign-off before any further environment promotion.
