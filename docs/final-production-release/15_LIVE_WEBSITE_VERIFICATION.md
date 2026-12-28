# 15 — Live Website Verification

## Status

The new release is not live, so its workflows were not verified on production.

## Observed on https://eprojecto.com

- The homepage loaded successfully.
- `/health/ready` returned `ready` with the database connected.
- `/version.json` returned the single-page application, which is expected for the currently deployed revision.
- `/api/v1/public/training-admission/config` returned the old response with no campaigns.

No production records were created or modified.

## Smoke tests after deployment

1. Confirm the revision in `/health/ready` and `/version.json`.
2. Sign in with an authorized administrator account.
3. Open each institutional course section, the admission pages, and the announcement and popup pages.
4. Check trainer and trainee portals with authorized accounts.
5. Repeat representative pages in Arabic and English at desktop and mobile widths.
6. Watch backend logs for 5xx responses and worker errors during the verification window.
