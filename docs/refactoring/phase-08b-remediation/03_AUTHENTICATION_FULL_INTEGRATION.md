# 03 — Authentication full integration (SEC-AUTH)

Transport: local email capture sink patches `email.service` before app load (no real email). Persistence: disposable PostgreSQL.

## Results (`manifests/phase8br-core-runner.json` SEC-AUTH)

| Case | Result |
|------|--------|
| Register new user | PASS 201 |
| OTP captured locally | PASS (6 digits; not written to evidence) |
| Invalid OTP | PASS 400 |
| OTP verify | PASS 200 |
| OTP replay / already verified | PASS |
| `email_verified_at` persisted | PASS |
| Duplicate registration | PASS 409 |
| Forgot password + reset OTP + reset password | PASS |
| Login after reset contract | PASS (403 pending activation per policy) |
| Seeded student login | PASS |
| Admin MFA enroll → session | PASS (A and B) |

## Defect fixed

University admin MFA sessions previously hit `PORTAL_MISMATCH` because `loadCurrentAuthContext` omitted the `organizationType` fallback present in `toLoginUser`. Fixed in `backend/src/modules/auth/currentAuthContext.js`.

## Residual

Expired OTP timing, full session revocation/expiration matrix, and invalid MFA challenge remain partly covered by unit suites. HTTP runner emphasizes register → OTP → reset → MFA session.

**SEC-AUTH: CLOSED for release-blocker intent on disposable PG** (expanded session negatives remain nice-to-have).
