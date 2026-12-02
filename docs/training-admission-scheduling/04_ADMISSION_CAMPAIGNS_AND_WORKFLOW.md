# 04 — Admission Campaigns and Workflow

## Campaign model

Campaigns (`admission_campaigns`) are the **time-bounded admission window** for a training intake. Core fields:

| Field | Role |
|-------|------|
| `code` | Unique business key (admin-defined) |
| `name_ar` / `name_en` | Public titles |
| `status` | `draft` → `published` → `closed` → `archived` |
| `opens_at` / `closes_at` | Application window (`timestamptz`) |
| `training_starts_on` / `training_ends_on` | Planned training dates (`date`) |
| `categories[]` | Subset of `UNIVERSITY_FT`, `BTEC_IT`, `BTEC_BUSINESS`, `OTHER` |
| `delivery_modes[]` | Allowed modes for the campaign |
| `capacity_limit` | Optional campaign-level cap (not enforced in commit path yet) |
| `public_visible` | Must be true with `published` for public apply |
| `settings_json` | Extensibility hook |

Pathways may be global (`admission_pathways.campaign_id` null) or campaign-scoped. `ensureDefaultPathways()` seeds IT/business/field-training pathway codes on config fetch.

### Public eligibility (`assertCampaignOpen`)

An application is accepted only when:

1. `status === 'published'`
2. `public_visible === true`
3. `now >= opens_at` (if set)
4. `now <= closes_at` (if set)

Errors use code `ADMISSION_CAMPAIGN_CLOSED`.

### Admin API

| Method | Path | Role |
|--------|------|------|
| GET | `/admin/training-admission/campaigns` | List (optional `status` filter) |
| PUT | `/admin/training-admission/campaigns` | Create/update (`body.id` for update) |

Requires `authenticate` + `authorizeRoles('super_admin', 'admin')`.

## Application status machine

Canonical transitions live in `admission.status.js` (`TRANSITIONS`). `transitionApplication` and scheduling commit call `assertTransition`.

```
SUBMITTED → UNDER_REVIEW | WITHDRAWN | CANCELLED
UNDER_REVIEW → INFORMATION_REQUIRED | PRE_ACCEPTED | REJECTED | WITHDRAWN
INFORMATION_REQUIRED → UNDER_REVIEW | WITHDRAWN | REJECTED
PRE_ACCEPTED → WAITING_FOR_SCHEDULE | WAITLISTED | REJECTED | WITHDRAWN
WAITING_FOR_SCHEDULE → SCHEDULE_PROPOSED | WAITLISTED | WITHDRAWN | CANCELLED
WAITLISTED → SCHEDULE_PROPOSED | WAITING_FOR_SCHEDULE | WITHDRAWN | CANCELLED
SCHEDULE_PROPOSED → AWAITING_CONFIRMATION | WAITING_FOR_SCHEDULE | WAITLISTED | CANCELLED
AWAITING_CONFIRMATION → CONFIRMED | WAITING_FOR_SCHEDULE | WAITLISTED | WITHDRAWN | CANCELLED
CONFIRMED → ENROLLED | CANCELLED | WITHDRAWN
ENROLLED → IN_TRAINING | CANCELLED
IN_TRAINING → COMPLETED | CANCELLED
```

Terminals: `REJECTED`, `WITHDRAWN`, `CANCELLED`, `COMPLETED` (no outbound edges).

Each change appends `admission_application_events` (`from_status`, `to_status`, `actor_user_id`, `reason`).

### Admin transition endpoint

`POST /admin/training-admission/applications/:id/transition`  
Body: `{ "status": "<target>", "reason": "optional" }`

### Waitlist

`POST /admin/training-admission/applications/:id/waitlist`  
Sets status `WAITLISTED` and upserts `admission_waitlist_entries` (`priority` default 0).

## Operational workflow (recommended)

1. **Publish campaign** with categories, window, and pathways.
2. **Public submit** → `SUBMITTED` (reference `EP-TR-YYYY-NNNNNN`).
3. **Staff review** → `UNDER_REVIEW` → `PRE_ACCEPTED` or `REJECTED` / `INFORMATION_REQUIRED`.
4. **Queue for scheduling** → `WAITING_FOR_SCHEDULE` (or `WAITLISTED` if no capacity).
5. **Preview distribution** → `POST .../scheduling/preview`.
6. **Commit assignments** → `SCHEDULE_PROPOSED` + seat hold + group assignment row.
7. **Applicant confirm** (future UI) → `AWAITING_CONFIRMATION` → `CONFIRMED`.
8. **Enrollment bridge** → `ENROLLED` → link `linked_user_id` and FT / institution training enrollment (**not automated yet** — see doc 09).
9. **Delivery** → `IN_TRAINING` → `COMPLETED`.

## Implementation notes and gaps

### Scheduling preview vs commit status

`runSchedulingPreview` includes applications in `PRE_ACCEPTED`, `WAITING_FOR_SCHEDULE`, or `WAITLISTED`.  
`commitDistribution` calls `assertTransition(app.status, 'SCHEDULE_PROPOSED')`, which is **only valid from** `WAITING_FOR_SCHEDULE` or `WAITLISTED` — **not** from `PRE_ACCEPTED`. Operators must transition `PRE_ACCEPTED → WAITING_FOR_SCHEDULE` before commit, or commit will return `ADMISSION_INVALID_TRANSITION`.

### Post-`SCHEDULE_PROPOSED` automation

No public endpoint yet for applicant confirmation (`AWAITING_CONFIRMATION` → `CONFIRMED`). Reservation expiry job for `admission_seat_reservations.holds_until` is **not implemented** in this module (schema supports `expired` / `released`).

### Tracking

`POST /public/training-admission/applications/track` accepts `referenceCode` plus **either** valid tracking token **or** matching email. Returns sanitized `publicApplicationView` + `availability`.

### Notifications

`submitApplication` reserves a hook for staff notifications; no rules are wired in this slice. Platform `notificationRules` can target future admission events.

## Timezone

Campaign windows are stored as `timestamptz`. Public config advertises **`Asia/Amman`**; session rows default `timezone = 'Asia/Amman'`. Campaign open/close comparisons use server `Date.now()` — production should align Node/process TZ with Jordan or convert explicitly in a follow-up.