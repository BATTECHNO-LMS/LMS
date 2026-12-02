# 08 — Authentication / OTP / MFA E2E

## HTTP auth (`http-auth-tenant-e2e.json`)

| Check | Result |
|-------|--------|
| Health / ready | PASS |
| Invalid password → 401 | PASS |
| Student login → session token | PASS |
| Restricted account → 403 | PASS |
| `/auth/me` | PASS |
| Logout | PASS |
| Admin login MFA enrollment gate | Observed `MFA_ENROLLMENT_REQUIRED` |

## MFA enrollment (`http-mfa-enroll-e2e.json`) — **6/6 PASS**

Login → enroll/start → TOTP verify → complete → session → `/me`.  
Challenge tokens / recovery codes / OTP codes **not** written to reports.

## OTP / email verification

Local Mailpit container **not** started (Docker unavailable). Registration OTP persistence against real tables: **PARTIAL / NOT fully E2E'd** in this cycle. Password hashing + session issuance proven for seeded verified student.
