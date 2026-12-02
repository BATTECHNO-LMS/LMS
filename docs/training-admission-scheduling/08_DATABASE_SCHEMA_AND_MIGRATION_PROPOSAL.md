# 08 — Database Schema & Migration Proposal

**Status:** Additive models added to `backend/prisma/schema.prisma`.  
**Do NOT apply to production Neon until owner approval.**

## Models introduced

`admission_campaigns`, `admission_pathways`, `admission_schools`, `admission_rooms`, `admission_trainer_profiles`, `admission_training_groups`, `admission_applications`, `admission_application_events`, `admission_group_assignments`, `admission_seat_reservations`, `admission_waitlist_entries`, `admission_sessions`, `admission_reschedule_requests`, `admission_reference_counters`

## Local validation only

```bash
# Disposable local Postgres only — never production
npx prisma migrate dev --name admission_scheduling --create-only
# Review SQL, then apply on disposable DB only
```

## Compatibility

- No changes to existing Field Training or `training_*` tables.
- Unique guard: `(campaign_id, email, category)` prevents duplicate applications per campaign category.
- Reference codes: `EP-TR-{YEAR}-{NNNNNN}` via `admission_reference_counters`.

## Rollback

Drop admission_* tables in reverse FK order if needed on disposable environments.
