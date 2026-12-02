# 07 — Capacity and Concurrency Validation

## Capacity model

Occupancy is tracked at the **training group** level:

| Counter | Meaning |
|---------|---------|
| `max_capacity` | Upper bound for cohort |
| `reserved_seats` | Holds after `scheduling/commit` (proposal + time-limited reservation) |
| `confirmed_seats` | Intended for post-confirmation enrollment (not incremented in current commit path) |

Effective physical cap may be lower when a **room** is attached:

```text
effectiveRoomCapacity(room) = min(seat_capacity, computer_count ?? seat_capacity)
openSeats(group, room) = min(max_capacity, effectiveRoomCapacity) - reserved_seats - confirmed_seats
```

Used in both preview (`_proposed` simulation) and commit (live counters).

### HTTP semantics

- Commit when `open <= 0`: **409** `ADMISSION_CAPACITY` with message `Group {code} is full`.
- Invalid group/campaign mismatch: **400**.

## Transactional commit (`commitDistribution`)

`prisma.$transaction` loops assignments sequentially:

1. `findUnique` group + room
2. Recompute `openSeats` — **optimistic per row** inside one transaction
2. `assertTransition` → `SCHEDULE_PROPOSED`
3. `reserved_seats: { increment: 1 }`
4. Insert assignment + reservation
5. Update application status + event

**Serializable isolation is not explicitly requested** — behavior relies on Prisma default transaction isolation (usually Read Committed on PostgreSQL). Under concurrent commits for the **last seat**, two transactions may both pass `open > 0` before either increments unless the database enforces stricter isolation or row-level locking.

### Concurrency risk (documented)

| Scenario | Current mitigation | Gap |
|----------|-------------------|-----|
| Two admins commit same last seat | Single transaction per request; serial increment | No `SELECT ... FOR UPDATE` on group row |
| Preview then dual commit | Second commit may 409 on capacity | Race window between preview and commit |
| Duplicate application submit | Unique `(campaign_id, email, category)` + idempotency key | Strong |
| Reference code generation | `admission_reference_counters` upsert per year in same TX as create | Good for references |

### Recommended hardening (not implemented)

```sql
-- Pattern for future commit path
SELECT id, max_capacity, reserved_seats, confirmed_seats
FROM admission_training_groups
WHERE id = $1
FOR UPDATE;
```

Or raise isolation to `Serializable` for commit endpoint only.

## Application-level deduplication

| Mechanism | Behavior |
|-----------|----------|
| `idempotency_key` unique | Replay returns existing app, `trackingToken: null`, `replayed: true` |
| `uq_admission_apps_campaign_email_category` | Prisma `P2002` → 409 `ADMISSION_DUPLICATE` |

Submit runs reference allocation + insert in **one transaction**.

## Seat reservations

`admission_seat_reservations`:

- `status`: `held` | `confirmed` | `expired` | `released` | `cancelled`
- `holds_until`: set on commit (`holdHours` default 48)

**No cron/worker** in repo expires holds or decrements `reserved_seats` — operational gap documented for ops runbooks until implemented.

## Campaign capacity_limit

`admission_campaigns.capacity_limit` is stored but **not enforced** in `submitApplication` or scheduling services.

## Waitlist

Waitlist does not reserve capacity. `placeOnWaitlist` only changes status and upserts waitlist row.

## Validation checklist for QA

1. Create group `max_capacity=1`, commit one assignment — second commit returns 409.
2. Parallel dual-commit load test — **not run** (see doc 13).
3. Room with `computer_count=10`, `seat_capacity=30`, `max_capacity=25` — effective cap 10.
4. Preview with two apps and one seat — second unassigned or lower priority by FIFO.

## Status transition guard

Commit calls `assertTransition(current, 'SCHEDULE_PROPOSED')` — prevents double-commit from same state if first commit succeeded (status already `SCHEDULE_PROPOSED` → transition fails 400).