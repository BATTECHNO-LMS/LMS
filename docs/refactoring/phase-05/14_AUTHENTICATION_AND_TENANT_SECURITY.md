# Authentication and tenant security

## Auth

**No auth.service decomposition.** MFA/crypto/session unit tests PASS under isolation.

## Email / Resend

- `resend` npm package absent from `package.json` (Phase 1).
- No `require('resend')` in `backend/src`.
- Email delivery unit tests use mocked providers.

## Tenant

`organizationScope` / `universityScope` tests PASS. Null org scope must not imply global access — unchanged.