# 09 — Multi-tenant security E2E

| Test | Result | Evidence |
|------|--------|----------|
| Uni A admin filter denies Uni B id | PASS | integration-core |
| Null university scope → 403 | PASS | integration-core |
| Student A not queryable under Uni B | PASS | Prisma |
| Student token → admin FT opportunity | **403** AUTHORIZATION_DENIED / PORTAL_MISMATCH | http-auth-tenant |
| Admin B (post-MFA) → Uni A opportunity | **403/404** | http-mfa-enroll |
| Confirmed data leakage | **None observed** in executed cases | |

Institution isolation: synthetic orgs seeded; deep institution-portal HTTP matrix remains **PARTIAL**.
