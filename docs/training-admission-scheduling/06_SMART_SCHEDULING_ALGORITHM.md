# 06 — Smart Scheduling Algorithm

## Design stance

`backend/src/modules/trainingAdmission/admission.scheduling.engine.js` implements a **deterministic constraint-based allocator** — no external AI. Documented product language may call this “smart scheduling”; behavior is fully reproducible from DB inputs.

**Hard constraints** eliminate candidates. **Soft preferences** rank survivors. Hard rules are never relaxed in preview.

## Entry points

| Function | Caller |
|----------|--------|
| `previewDistribution({ applications, groups })` | `runSchedulingPreview` (admin API) |
| `openSeats(group, room)` | Preview + `commitDistribution` |
| `effectiveRoomCapacity(room)` | Capacity math |
| `availabilityOverlap(applicantAvailability, groupWeekly)` | Per-candidate check |

### Eligible inputs (admin preview)

**Applications:** same `campaign_id`, status ∈ `{ PRE_ACCEPTED, WAITING_FOR_SCHEDULE, WAITLISTED }`, optional ID filter.

**Groups:** status ∈ `{ draft, open }`, includes `room`, `trainer_profile`, `pathway`.

## Processing order

Applications sorted by **`submitted_at` ascending** (FIFO). Each applicant receives at most one group in preview.

For each applicant, every group is scored or rejected.

## Hard constraints (rejection reasons)

| Check | Reason code |
|-------|-------------|
| `group.category !== app.category` | `category_mismatch` |
| `app.pathway_id` set and `group.pathway_id` differs | `pathway_mismatch` |
| `app.delivery_mode` set and differs from group | `delivery_mismatch` |
| No open seats | `capacity_full` |
| `group.required_hours < app.required_hours` (when both set) | `insufficient_planned_hours` |
| Pathway `required_trainer_tags` not ⊆ trainer `specializations` | `trainer_competency` |
| Applicant hard availability conflicts with `group.weekly_schedule` | `hard_unavailable_<day>` or `availability` |

### Capacity

```text
openSeats = min(group.max_capacity, effectiveRoomCapacity(room))
          - group.reserved_seats
          - group.confirmed_seats
```

`effectiveRoomCapacity = min(seat_capacity, computer_count ?? seat_capacity)`.

Preview tracks `_proposed` per group so multiple assignments in one run do not over-subscribe.

### Availability JSON

Day keys: `sun` … `sat` (constants `DAY_KEYS`).

`availabilityOverlap` interprets:

- `hard` / `mandatory` / top-level day map
- `soft` / `preferred` for scoring
- Day value `false` or `'unavailable'` → hard fail

Group `weekly_schedule[day]` non-empty means training occurs that day; applicant must not mark the day hard-unavailable.

Frontend submits period arrays (`morning`, etc.) under each day; engine treats non-empty preferred alignment as +1 soft point per matching day.

## Soft scoring (ranking)

Among groups passing hard checks:

| Signal | Weight idea |
|--------|-------------|
| Availability soft overlap | `softScore * 10` |
| Remaining seats (capped) | `+ min(open - proposed, 5)` |
| Preferred start date proximity | up to `+20` decaying by day delta vs `group.starts_on` |

Sort: **higher soft score first**, tie-breaker **group `code` ascending**.

Assignment record includes `explanation_en` / `explanation_ar` template strings.

Unassigned applicants: `{ reasons: ['no_eligible_group'] }`.

## Utilization report

Per group after preview:

- `maxCapacity`, `reserved`, `confirmed`, `proposedInPreview`, `remainingAfterPreview`

## Commit vs preview

Preview is read-only. **Commit** re-checks `openSeats` inside a transaction, increments `reserved_seats`, creates assignment + reservation, and transitions status to `SCHEDULE_PROPOSED` (see doc 07).

Commit does **not** re-run full soft ranking — it trusts admin-selected rows from preview output.

## Known limitations (honest)

1. **No trainer calendar/session overlap** — `admission_sessions` indexes exist; engine does not query them.
2. **No cross-group trainer double-booking** across campaigns.
3. **FIFO only** — waitlist `priority` is not used in preview ordering.
4. **`PRE_ACCEPTED` in preview** but commit requires transition-compatible status (see doc 04).
5. **Period-level matching** — frontend sends periods; group weekly JSON structure for periods is not deeply validated (day-level hard check is primary).
6. **No optimization** — greedy best-per-applicant, not global LP/min-cost flow.

## Future enhancements (schema-ready)

- Pull `admission_waitlist_entries.priority` into sort key after FIFO tie.
- Session generator from `weekly_schedule` + `operating_hours` with trainer `max_*_hours`.
- Applicant-facing accept/decline proposal updating `confirmed_seats` vs `reserved_seats`.