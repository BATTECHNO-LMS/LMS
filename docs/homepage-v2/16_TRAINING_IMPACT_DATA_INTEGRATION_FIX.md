# 16 — Training Impact Record Data Integration Fix

**Date:** 2026-12-03  
**Production modified:** NO  
**Deployment performed:** NO

## Exact root cause

The public frontend is built with `VITE_API_BASE_URL=""` (same-origin Nginx proxy).  
Landing stats correctly call `/api/v1/public/landing-stats`.

The Training Impact Record hook called:

```text
GET /public/training-achievements
```

instead of:

```text
GET /api/v1/public/training-achievements
```

On production that request never reaches the Express API (Nginx serves HTML / non-API route). Axios fails → `data = null` → counters render `—` and universities appear empty. This looked like “no data” even though the backend already aggregated real Field Training rows.

Secondary UI bug: `Counter` treated `value <= 0` as unavailable, so legitimate zeros would also show `—`.

## API endpoint

| Item | Value |
|------|-------|
| Endpoint | `GET /api/v1/public/training-achievements` |
| Optional filter | `?year=YYYY` |
| University detail | `GET /api/v1/public/training-achievements/universities/:universityId` |

### HTTP response before (browser path)

- Requested `/public/training-achievements` → **non-API / failed** (observed as failed client request; empty FE state)
- Backend itself (correct path) already returned real aggregates when probed on the host, e.g. `totalTrainees: 459`, universities populated

### HTTP response after (code fix)

- FE now uses `endpoints.public.trainingAchievements` → `/api/v1/public/training-achievements`
- Envelope: `{ success: true, data: { platform, universities, years, btec, historical, ... } }`

## Incorrect filters / mappings identified

1. **Wrong absolute API path** on FE (`/public/...` missing `/api/v1`) — primary cause
2. **Counter mapping** hid zeros as dashes
3. **Error state** showed “no universities” on API failure
4. **Year options** derived only from historical CMS rows (often empty), not FT activity years
5. **Year filter** did not affect university list / platform aggregates (now optional `?year=` + university `years[]`)
6. Admin CMS / achievements / admission clients had the same `/api/v1` omission (fixed in the same pass)

## Existing source models used

| Metric | Canonical source |
|--------|------------------|
| طلبة شاركوا فعليًا | Distinct `field_training_applications.student_id` where `status=approved`, user `active`, role `student` |
| متدربون نشطون | Same set ∩ active training statuses ∩ no completion letter timestamp |
| طلبة أتموا التدريب | `training_status=completed` OR `completion_letter_issued_at IS NOT NULL` |
| خطابات إتمام رسمية | `field_training_completion_letters` with `status=issued` (count by letter id) |
| ساعات تدريب مكتملة | `SUM(completed_training_hours)` on qualifying applications |
| جامعات مشاركة | Distinct `COALESCE(opportunity.university_id, user.primary_university_id)` |
| مؤسسات تعليمية مشاركة | Distinct active `organizations` type INSTITUTION with ACTIVE/COMPLETED/REQUIREMENTS_COMPLETED enrollments |
| برامج تدريبية مكتملة | Archived FT opportunities + COMPLETED/ARCHIVED training programs |

Historical CMS rows remain **separate** (`historical.displayedSeparately`) and are not required for platform metrics.

## Historical records supported

- Approved applications regardless of opportunity `published` vs `archived` / `in_progress`
- Completed and currently active training statuses
- Issued completion letters with stable letter rows (regeneration updates same row; downloads not counted)
- University attribution via opportunity university first, else student `primary_university_id`

## University relationships used

`COALESCE(field_training_opportunities.university_id, users.primary_university_id)` joined to `universities`.

Unresolved affiliations (null university) remain in **global** trainee counts and are simply absent from university cards — not silently dropped from totals.

## Verified host probe totals (read-only, production host local curl)

Observed when calling the correct backend path on the server:

| Metric | Value |
|--------|------:|
| totalTrainees | 459 |
| activeTrainees | 214 |
| completedTrainees | 244 |
| completedHours | 34528 |
| issuedLetters | 245 |
| participatingUniversities | 9 |
| participatingInstitutions | 3 |
| completedPrograms | 7 |

Universities returned include Tafila Technical University, Mutah, Al-Isra, Al-Ahliyya Amman, and others with non-zero trainee counts.

## Files modified

- `frontend/src/services/endpoints.js`
- `frontend/src/features/homepage/useTrainingAchievements.js`
- `frontend/src/features/homepage/useHomepageCms.js`
- `frontend/src/features/trainingAdmission/trainingAdmission.api.js`
- `frontend/src/components/landing/v2/TrainingImpactRecordSection.jsx`
- `frontend/src/pages/admin/contentHub/AchievementRecordsAdminPage.jsx`
- `frontend/src/pages/admin/contentHub/HomepageManagementPage.jsx`
- `backend/src/modules/public/trainingAchievements.repository.js`
- `backend/src/modules/public/trainingAchievements.service.js`
- `backend/src/modules/public/trainingAchievements.controller.js`
- `backend/tests/trainingAchievements.paths.unit.test.js`
- `docs/homepage-v2/16_TRAINING_IMPACT_DATA_INTEGRATION_FIX.md`

## Database changes required

**None.** No migrations, no backfills, no production writes.

## Browser verification

After frontend redeploy (not performed in this task):

1. Network: `GET /api/v1/public/training-achievements` → 200 JSON with `platform.totalTrainees > 0`
2. Console: no failed `/public/training-achievements` 404/HTML
3. Counters show numbers; university cards list participating universities
4. Failed request shows alert, not “no documented universities”
5. Zero remains `0`

## Test results

```text
node --test tests/trainingAchievements.paths.unit.test.js tests/trainingAchievements.unit.test.js
→ 5/5 pass
```

## Go-live note

Code fix is local until an authorized frontend (and optionally backend) redeploy. Backend aggregation already worked; the homepage could not reach it due to the missing `/api/v1` prefix.
