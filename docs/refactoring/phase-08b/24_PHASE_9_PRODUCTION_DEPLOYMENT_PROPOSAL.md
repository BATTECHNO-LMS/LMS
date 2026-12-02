# 24 — Phase 9 production deployment proposal (PROPOSAL ONLY)

**Not authorized to execute.**

## Candidate

- Git HEAD: `30e78ee99ed37fb4f02e074da44d20e99be0ba53`
- Effective tested tree: HEAD + accumulated dirty Phase 0–8B changes (must be inventoried/committed by owner before deploy)
- Rollback: prior phase rollback-snapshots + git history; disposable PG is unrelated to prod

## Required owner approvals

1. Accept PARTIAL Phase 8B gaps or complete remediation.
2. Explicit production change window.
3. Backup verification of current production PostgreSQL/Neon.
4. Confirm `/root/eprojecto` migration state with evidence (do not assume success).

## Plan outline

1. Verify current production architecture & health endpoints (read-only first).
2. Take verified backups.
3. Build containers from exact candidate lockfiles.
4. Apply only pending migrations via existing `prisma migrate deploy` path.
5. Controlled cutover; SSE proxy; asset caching; authenticated smoke.
6. Monitor 502/503/504 root cause separately (historical upstream still unverified).
7. Rollback triggers: migration failure, auth outage, tenant leak, elevated 5xx.

**Do not connect to production from this phase.**
