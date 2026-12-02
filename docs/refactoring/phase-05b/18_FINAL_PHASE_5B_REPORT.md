# 18 — Final Phase 5B report

## EPROJECTO ARCHITECTURE RECOVERY — PHASE 5B

**Status: PARTIAL**

### Architecture

- Major services reviewed: evaluation, trainingPrograms, fieldTraining, workflow, users, help
- Major services refactored: evaluation, trainingPrograms, fieldTraining, workflow helpers
- Domain responsibilities extracted: templates, policyAdmin, ratings, generation helpers, enrollment, attendance, opportunities.admin, applications
- Canonical scoring preserved; no competing implementations
- Deferred: users, help, auth

### Field Training

- Evaluation LOC: 3354 → 2218
- Training Programs: 2316 → 1700
- Field Training service: 1994 → 928
- Workflow: 2058 → 2008
- Public exports preserved: YES
- Scoring preserved: YES
- Transaction semantics: preserved (moved with bodies)

### Measured runtime

See `manifests/phase5b-runtime-benchmarks.json` — app require ~2434 ms; concurrency 1/10/25/50 recorded; excel synthetic measured; event loop sample recorded.

### Validation

- Backend 1398/3 PRE_EXISTING; FE 251/1; DB NOT_TESTED; new regressions none

### Safety

DB/prod/deploy/commit: NO. Owner changes preserved. Rollback available.

### Next

PHASE 7 — ASSETS & MEDIA OPTIMIZATION
