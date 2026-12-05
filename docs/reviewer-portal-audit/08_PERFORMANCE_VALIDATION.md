# 08 — Performance Validation

## Bundle (production build, `npm run build` + `npm run check:bundle-budget`)

| Metric | Value | Budget result |
|---|---|---|
| Entry JS (gzip) | 93.28 kB | Within soft budget |
| Initial JS graph (gzip) | 177.14 kB | Within soft budget |

The two new reviewer opportunity pages are lazy chunks; `ftReportLabels.js` and `FieldTrainingReportsNsOutlet.jsx` are a few hundred bytes. The namespace gate loads locale JSON that the pages needed anyway (previously they rendered raw keys instead).

## Network

- Duplicate application requests per route (after passes): **0**. The only duplicates observed are the single reliability retry on the CMS 500s caused by the isolated-DB schema gap (O-02).
- Dashboard "unread alerts" reuses the notification-bell query key — no additional request.
- Dashboard no longer calls `GET /reports/universities` for university reviewers (the result was only used for the mislabelled counter) — one request fewer per dashboard load.
- 403 noise removed: before, each reviewer page produced `POST /auth/session/activity` 403 (18 failed requests in the 15-route pass); after: 0.

## Backend

- Supervisor scoping is applied in the Prisma `where` (`id in assigned`) instead of loading all university applications and post-filtering.
- Task counts use one `groupBy` per dashboard request.

## Asset budget

`npm run check:asset-budget` fails on raster files in `frontend/src/assets/partners/_incoming/` (homepage partner assets, outside reviewer scope, not touched) — O-04.
