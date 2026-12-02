# 15 — Phase 9 deployment proposal

**Do not start Phase 9 automatically.**

## Preconditions for owner to consider Phase 9 planning

1. Owner review and acknowledgment of P8B-SCHEMA-001 `@@map` (no physical migration)
2. Explicit decision on web-only vs web+mobile scope
3. CLS median ≤ 0.1 **or** accepted residual with product sign-off
4. NET budget accepted as justified inventory **or** further consolidation
5. Production migration checkpoint identified by owner (not via production access from this agent)
6. Fresh dist checksums attached to the exact approved candidate
7. FT completion-letter / scoring terminal path completed or explicitly deferred

## Proposed Phase 9 scope (only after approval)

- Controlled production migration plan using known checkpoint
- Staged deploy with rollback snapshots
- Post-deploy smoke (auth, tenant, FT read paths)
- Mobile track separate unless owner expands scope

This document is a proposal only — **not authorization**.
