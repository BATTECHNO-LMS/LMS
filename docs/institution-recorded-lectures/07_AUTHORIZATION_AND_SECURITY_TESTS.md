# 07 — Authorization and security tests

## Rules verified

- Import and manage routes use institution manage authorization
- Assigned trainers can preview/import within assigned course scope
- Trainees cannot import
- Trainees can read published lectures for enrolled courses
- Cross-portal university access to an institution course lecture list is denied
- Organization isolation uses existing `assertOrganizationAccess`
- Trainer-only users go through `assertTrainerProgramAccess`
- YouTube credentials remain backend-only
- URL parsing rejects non-YouTube / SSRF-like hosts without fetching them

## Local API results (2026-12-26)

| Check | Result |
|---|---|
| Assigned trainer YouTube preview | 200 |
| Trainee YouTube preview/import | 403 |
| University portal lecture list | 403 |
| Duplicate single import | 409 |
| Rejected requests | no extra lecture rows created |

## Unit tests

`backend/tests/trainingRecordedLectures.parity.unit.test.js` covers:

- URL parser reuse
- mocked single import and duplicate rejection
- multi-page playlist order, unavailable skip, duplicates
- seek-to-end does not complete
- attendance does not overwrite attended/finalized records
- frontend sources do not contain YouTube API credentials
- Field Training recorded-lecture routes remain unchanged

Field Training recorded-lecture unit suites were re-run with the institution suite: **117 pass / 0 fail** including baseline manifest.

## Full unit suite note

`npm run test:unit` reported **1429 pass / 2 fail** before the baseline manifest list was updated. After adding the new migration name, the baseline test passed.

The remaining known failure is pre-existing and unrelated:

- `tests/institutionPortal.unit.test.js` — `rejects login without portalType (BUG-013)`  
  Current `loginSchema` treats `portalType` as optional. This work did not change auth validation.

## Secrets

YouTube API keys, MFA secrets, and tokens are not included in this document or screenshots.
