# 05 — Training Groups and Resources

## Resource entities

Admission scheduling binds **campaign + pathway + category** to concrete delivery resources.

### Rooms (`admission_rooms`)

| Field | Purpose |
|-------|---------|
| `seat_capacity` | Physical seats |
| `computer_count` | Lab seats (effective capacity = `min(seats, computers)` in scheduler) |
| `pathway_tags` | Optional tag filter for room suitability |
| `operating_hours` | JSON for future session generation |
| `equipment_json` | Room metadata |

Admin: `GET/PUT /admin/training-admission/rooms`.

### Trainer profiles (`admission_trainer_profiles`)

Linked to platform `user_id` (unique). Fields:

- `specializations[]` — matched against `admission_pathways.required_trainer_tags` in the scheduling engine (hard reject if tags missing).
- `pathway_codes[]`, `max_daily_hours`, `max_weekly_hours`, `availability_json`, `unavailable_dates`.

No admin CRUD routes in `admission.routes.js` yet — profiles are expected to be seeded or added via Prisma/admin tooling.

### Schools (`admission_schools`)

BTEC directory **distinct from universities**:

- `supports_btec_it`, `supports_btec_biz`
- `is_verified` gates public dropdown
- Optional `organization_id` for future tenant linkage

Applications reference `school_id` or free-text `school_label_suggested`.

## Training groups (`admission_training_groups`)

A group is a **schedulable cohort** within a campaign.

| Field | Notes |
|-------|-------|
| `code` | Unique (`VarChar(80)`) |
| `category` | Must match applicant category at assign time |
| `delivery_mode` | Must match applicant when set |
| `trainer_profile_id`, `room_id` | Optional but drive constraints |
| `starts_on` / `ends_on` | Cohort dates |
| `weekly_schedule` | JSON keyed by `sun`–`sat` — used for availability hard checks |
| `required_hours` | Planned hours; must be ≥ applicant `required_hours` when both set |
| `min_capacity` / `max_capacity` | Defaults 5 / 20 |
| `reserved_seats` / `confirmed_seats` | Live occupancy counters |
| `status` | `draft`, `open`, `full`, `in_progress`, `completed`, `cancelled` |

Relations: `campaign` (cascade delete), `pathway` (restrict delete), optional trainer and room.

Admin: `GET/PUT /admin/training-admission/groups` with optional `campaignId` and `status` filters. List includes pathway, room, and trainer profile.

### Group lifecycle (intended)

1. **draft** — staff configuration
2. **open** — eligible for preview/commit (engine filters `draft` and `open`)
3. **full** — manual or automated when `openSeats === 0`
4. **in_progress** / **completed** — operational states (transitions not coded in services yet)

## Assignments and reservations

When scheduling is **committed** (`commitDistribution`):

1. Validates group belongs to campaign and has `openSeats > 0` (`openSeats` in `admission.scheduling.engine.js`).
2. Creates `admission_group_assignments` (`status: proposed`, bilingual explanations, `score_json`).
3. Increments `reserved_seats` on the group.
4. Creates `admission_seat_reservations` (`status: held`, `holds_until` = now + `holdHours`, default **48**).
5. Sets application `SCHEDULE_PROPOSED` and logs event `scheduling_commit`.

Unique: one assignment row per `(group_id, application_id)`.

## Sessions (`admission_sessions`)

Schema supports per-group scheduled sessions with trainer, room, `starts_at`/`ends_at`, default timezone **Asia/Amman**, and indexes for room/trainer overlap queries. **No service layer** generates sessions from `weekly_schedule` in the current module — reserved for calendar integration.

## Reschedule requests (`admission_reschedule_requests`)

Table exists (`pending` default) for applicant-initiated moves; **no routes** implemented yet.

## Pathways (`admission_pathways`)

Global catalog with optional `campaign_id`. Default seeds include web/software/cybersecurity, digital marketing, business management, and **field-training-general** for `UNIVERSITY_FT`.

Capacity fields on pathway (`min_capacity`, `max_capacity`) inform planning; group-level caps enforce scheduling.

## Admin scheduling endpoints

| Endpoint | Function |
|----------|----------|
| `POST /admin/training-admission/scheduling/preview` | Body: `{ campaignId, applicationIds?, groupIds? }` → assignments / unassigned / utilization |
| `POST /admin/training-admission/scheduling/commit` | Body: `{ campaignId, assignments: [{ applicationId, groupId, score?, explanation_ar?, explanation_en? }], holdHours? }` |

## Design constraints reflected in code

- **Schools ≠ universities** — university labels on applications are nullable for BTEC; school fields unused for `UNIVERSITY_FT` in the form.
- **Hard constraints are not relaxed** in preview — if no group matches, applicant appears in `unassigned` with `no_eligible_group`.
- Room computer cap can block assignment even when `max_capacity` is higher (lab-bound pathways).