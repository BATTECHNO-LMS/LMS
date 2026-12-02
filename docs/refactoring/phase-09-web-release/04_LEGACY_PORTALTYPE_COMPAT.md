# 04 — Legacy mobile portalType compatibility

## Problem

Installed mobile clients may omit `portalType`. Prior backend `loginSchema` required it → `VALIDATION_ERROR`.

## Fix (backend only; no mobile work)

1. `portalType` optional on login body.
2. After password + account gates succeed, infer portal **only** when unambiguous:
   - university-only eligibility → `UNIVERSITY`
   - institution-only eligibility → `INSTITUTION`
3. Refuse inference (controlled `PORTAL_REQUIRED`) for:
   - global/super-admin
   - multi-portal accounts
   - no eligible portal
4. Explicit portalType still preferred and validated via existing portal access checks.
5. MFA / tenant isolation / auth gates unchanged.

## Tests

`backend/tests/portalAccess.legacyPortalType.unit.test.js` — **6/6 PASS**
