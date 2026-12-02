# 05 — Field Training full lifecycle (FT-LIFECYCLE)

Executed via real HTTP → Express → Prisma → disposable PostgreSQL (not manually seeded final states).

## Evidence

- `manifests/phase8br-core-runner.json`: create → publish → student list/apply → approve → hours 140 → progress → cross-tenant deny
- `manifests/phase8br-ft-lifecycle-extended.json`: **20/20 PASS** including attendance session + present mark, task create, hours persist, progress/snapshot, eligibility recalc, student `my-applications` visibility, duplicate apply 409

## Canonical scoring

Progress payload exposes attendance / tasks / assessments / hours / qualification under `FIXED_COMPONENTS_V1`. Completion-letter generation returned 404 while eligibility incomplete — expected policy gate; not claimed as letter PASS.

## Residual

PRE/POST submit, professional evaluation publish, recorded-lecture → PRESENT sync, and issued completion-letter PDF Arabic visual inspection remain incomplete for full 24-step terminal closure.

**FT-LIFECYCLE: ADVANCED / PARTIAL terminal** — enrollment through attendance, tasks, hours, and progress executed; completion artifacts still policy-gated.
