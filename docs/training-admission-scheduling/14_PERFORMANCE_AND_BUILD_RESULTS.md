# 14 — Performance and Build Results

**Status: PARTIAL — production frontend build and Prisma validate passed; before/after perf budgets not fully measured.**

## Build verification

| Target | Command | Result |
|--------|---------|--------|
| Prisma validate | `npx prisma validate` | **Pass** — schema valid |
| Frontend bundle | `npx vite build` | **Pass** — exit 0 |
| Scheduling unit tests | `node --test tests/trainingAdmission.scheduling.unit.test.js` | **5/5 pass** |
| Lint | ESLint on touched paths | Not re-run in this pass |

```text
Build: PASS (vite build, 2026-12-03)
Prisma validate: PASS
Scheduling unit tests: PASS (5/5)
Lint: PENDING
```

## Expected performance profile (design-level)

### Public config

- Single request aggregates campaigns, pathways, schools
- `ensureDefaultPathways()` runs upsert loop on **every** config fetch — **O(pathways)** small constant (~6); acceptable at low traffic; consider caching or startup seed for high traffic

### Submit

- One transaction: counter upsert + application insert + event insert
- Indexes: `uq_admission_apps_campaign_email_category`, `reference_code` unique

### Admin list applications

- Paginated (`pageSize` max 100), filters on status/category/campaign
- Indexes: `idx_admission_apps_campaign_status`, `idx_admission_apps_submitted`

### Scheduling preview

- In-memory **O(applications × groups)** greedy loop
- Typical intake sizes (hundreds × tens of groups) should stay sub-second in Node; **not measured**

### Scheduling commit

- Sequential loop in one transaction — latency grows linearly with assignment count; batch size should be moderated by admins

## Database

Proposed migration adds 15 tables and multiple indexes — see `08_DATABASE_SCHEMA_AND_MIGRATION_PROPOSAL.md` and `migrations_proposed/20260302_training_admission_scheduling/migration.sql`.

**No `EXPLAIN ANALYZE`** on preview-related queries yet.

## Rate limits

Submit 20/15min and track 60/15min per IP — protects abuse; may affect burst load testing from single IP.

## Frontend

Wizard is client-side state only; no heavy libraries. CSS in dedicated file — impact on bundle **not measured**.

## Monitoring (future)

Suggest metrics when live:

- `admission_submit_total{status}`
- `admission_schedule_commit_duration_ms`
- `admission_capacity_conflict_total`

## Sign-off

| Metric | Target | Measured | Pass |
|--------|--------|----------|------|
| p95 public submit | TBD | — | PENDING |
| p95 admin preview (500×50) | TBD | — | PENDING |
| Frontend LCP on `/training-application` | TBD | — | PENDING |