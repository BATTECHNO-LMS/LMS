# 03 — Application Form Implementation

## Overview

The public training application is a **seven-step wizard** at `/training-application` (`TRAINING_APPLICATION_PATH`), implemented in `frontend/src/pages/public/trainingApplication/TrainingApplicationPage.jsx` and styled with `training-application.css`. It targets **Jordan university field-training students** and **BTEC school students** as separate academic flows (schools are not universities).

All live reads and submits go through `frontend/src/features/trainingAdmission/trainingAdmission.api.js` against the backend mount `/public/training-admission`.

## Wizard steps

| Step | Key | Purpose |
|------|-----|---------|
| 0 | `category` | Pick `UNIVERSITY_FT`, `BTEC_IT`, or `BTEC_BUSINESS` |
| 1 | `academic` | University taxonomy **or** BTEC school selection |
| 2 | `pathway` | Pathway cards filtered by category; delivery mode |
| 3 | `personal` | Arabic name (required), EN name, email, phone, governorate; optional guardian |
| 4 | `availability` | Weekly day × period grid; preferred start date |
| 5 | `review` | Summary + privacy consent checkbox |
| 6 | `done` | Reference code and optional tracking token |

Deep-link: `?category=BTEC_IT` preselects category via `useSearchParams`.

## Public API contract

### `GET /public/training-admission/config`

Returns timezone **`Asia/Amman`**, categories, published campaigns, pathways, verified schools, hour bounds (`min` 80, `max` 300, `step` 10, `default` 160), delivery modes, time period codes, and a disclaimer that submission does not guarantee acceptance.

Implemented in `admission.publicConfig.service.js`. If DB tables are missing, pathways fall back to seeded defaults and campaigns may be empty.

### `POST /public/training-admission/applications`

Payload built on the review step (camelCase keys):

| Field | Source / notes |
|-------|----------------|
| `campaignId` | First published campaign or user selection |
| `category` | Step 0 |
| `pathwayId` | Step 2 |
| `universityLabel`, `facultyLabel`, `majorLabel` | Labels from internship journey taxonomy (`UNIVERSITY_FT`) |
| `academicYear`, `universityStudentNo` | University track |
| `schoolId`, `schoolLabelSuggested`, `btecGrade` | BTEC track (`admission_schools` or free-text school) |
| `requiredHours` | University hours dropdown (`HOURS_OPTIONS` / `DEFAULT_HOURS`) |
| `fullNameAr`, `fullNameEn`, `email`, `phone`, `governorate`, `city` | Personal |
| `deliveryMode` | `FACE_TO_FACE` \| `ONLINE` \| `HYBRID` |
| `preferredStartDate`, `earliestStartDate` | Dates (earliest only in form state; latest not exposed in UI yet) |
| `availability` | `{ hard: <grid>, soft: <same grid> }` — period arrays per day key `sun`–`sat` |
| `guardianName`, `guardianPhone` | When BTEC consent flag set |
| `consentRequired`, `consentAccepted` | School/guardian coordination |
| `idempotencyKey` | `crypto.randomUUID()` per page load — replays return same application |

Server validation (`admission.applications.service.js`):

- Campaign must be `published`, `public_visible`, and within `opens_at` / `closes_at` (evaluated in server local time; config exposes **Asia/Amman** for display).
- `category` must be listed on the campaign.
- `fullNameAr`, `email`, `phone`, and `availability` object are required.
- Consent enforced when `consentRequired` is true.
- Duplicate guard: unique `(campaign_id, email, category)` → HTTP 409 `ADMISSION_DUPLICATE`.

On success:

- Reference: **`EP-TR-{YEAR}-{NNNNNN}`** via `admission_reference_counters` (`admission.reference.js`).
- Status: `SUBMITTED` + audit row in `admission_application_events`.
- Tracking token: 24-byte hex, stored as SHA-256 hash, expires **30 days** (returned once to client).

### No campaign UX fallback

If `campaignId` is missing (no published campaign), the UI **does not call the API**; it shows `PENDING-CAMPAIGN` and `offline: true` so operators can validate the wizard before go-live.

## Academic data reuse

**University (`UNIVERSITY_FT`):**

- `JORDAN_UNIVERSITIES`, `getActiveFaculties`, `getMajorsForFaculty` from the internship journey feature — same taxonomy as field training journey, without coupling admission rows to FT tables at submit time.

**BTEC (`BTEC_IT` / `BTEC_BUSINESS`):**

- Verified schools from `admission_schools` (`is_active` + `is_verified`).
- Free-text `schoolLabelSuggested` when the school is not listed (schools ≠ universities — no university picker on this branch).
- Optional `consentRequired` toggles guardian fields and server-side consent check.

## Availability model

Frontend stores `availability[day] = ['morning'|'midday'|...]`. Submit wraps:

```json
{ "hard": { "mon": ["morning"] }, "soft": { "mon": ["morning"] } }
```

The scheduling engine (`admission.scheduling.engine.js`) reads `hard` / `mandatory` for **hard constraints** and `soft` / `preferred` for ranking. Marking a day `unavailable` or `false` in hard JSON blocks assignment.

## Internationalization and layout

- `useTranslation('landing')` with `defaultValue` fallbacks on all user strings.
- `useLocale().isArabic` drives labels; wizard root sets `dir={rtl|ltr}` and `lang`.
- `PublicMarketingShell` provides consistent public chrome.

## Rate limiting

`admission.routes.js`: submit **20**/15 min, track **60**/15 min per IP (`express-rate-limit`).

## Gaps / follow-ups

- `latestStartDate` exists on the Prisma model but is not collected in the wizard.
- `hardConstraints` / `softPreferences` JSON columns exist; the form currently duplicates availability into both hard and soft only.
- Admin UI for application review is API-only today (no dedicated React admin screen in this module).