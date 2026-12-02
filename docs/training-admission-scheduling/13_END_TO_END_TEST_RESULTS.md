# 13 — End-to-End Test Results

**Status: PARTIAL — scheduling engine unit tests pass; full browser/database E2E not yet run against disposable Postgres.**

This document records executed evidence and remaining scenarios.

## Automated tests

| Suite | Finding |
|-------|---------|
| Backend unit `tests/trainingAdmission.scheduling.unit.test.js` | **5/5 passed** (capacity, hard availability, deterministic assignment, category isolation) |
| Frontend component tests for `TrainingApplicationPage` | **None found** |
| Prisma migration applied in CI for `admission_*` | **Not applied** — models in `schema.prisma`; proposed SQL under `migrations_proposed/` for owner review only |

## Recommended E2E scenarios (not executed)

### Public apply — university

1. Publish campaign with `UNIVERSITY_FT`, open window, `public_visible`
2. Complete wizard; submit
3. Assert `201`, reference matches `^EP-TR-\d{4}-\d{6}$`, status `SUBMITTED`
4. Track with token → 200; track with wrong token and wrong email → 403
5. Duplicate submit same email/category → 409

### Public apply — BTEC

1. Campaign includes `BTEC_IT`
2. Select verified school, consent path, guardian fields
3. Submit without consent when `consentRequired` → 400

### Admin workflow

1. List applications, transition `SUBMITTED` → `UNDER_REVIEW` → `PRE_ACCEPTED` → `WAITING_FOR_SCHEDULE`
2. Create room, group (`open`), run preview
3. Commit assignment; assert `reserved_seats`, reservation `held`, status `SCHEDULE_PROPOSED`
4. Attempt commit from `PRE_ACCEPTED` without intermediate transition → expect 400

### Scheduling constraints

1. Full group → unassigned in preview
2. Category mismatch → no assignment
3. Room computer cap below seats → reduced open seats

### i18n smoke

1. Toggle locale AR/EN; verify wizard `dir` and titles

## Environment blockers

- Without applied migration, `submitApplication` fails at DB layer; public config catches errors and falls back to empty campaigns
- Frontend offline mode masks API when no `campaignId`

## Sign-off

| Role | Result | Date |
|------|--------|------|
| Engineering E2E | **Not run** | — |
| QA manual | **Not run** | — |
| Product UAT | **Pending** | — |

When tests are executed, append sections below with command logs and pass/fail counts.

### Execution log (placeholder)

```text
# Example future entry:
# pnpm --filter backend test -- admission
# Result: ...
```