# 04 — Multi-tenant security matrix (TENANT-E2E)

Actors: Uni A/B admins (MFA), students A/B, seeded opportunity/application on Uni A.

| Case | HTTP | DB mutation | Result |
|------|------|-------------|--------|
| Student → admin opportunity | 403 | n/a | PASS |
| Admin B → Uni A opportunity | 403 CROSS_SCOPE | n/a | PASS |
| Admin B → hours patch Uni A app | 403 | hours unchanged | PASS |
| Admin A → same-tenant opportunity | 200 | n/a | PASS |
| Student B apply Uni A opportunity | 403 | n/a | PASS |
| Prisma cross-uni filter / null scope fail-closed / isGlobal | integration-core | — | PASS |

Denial codes sometimes surface as a `SERVER_ERROR` wrapper while security events log `CROSS_SCOPE_ACCESS_DENIED` — authorization held; response-code hygiene is residual polish.

**Confirmed cross-tenant data exposure: none in executed tests.**

**TENANT-E2E: CLOSED for executed matrix.**
