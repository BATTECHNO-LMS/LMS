# 14 — Deployment Results

## Status

The release candidate was not deployed. Production continues to run the existing application.

## Infrastructure

| Item | Finding |
|---|---|
| Canonical host | VPS `srv1829646`, `/root/BATTECHNO_LMS` |
| Runtime | Docker Compose: `battechno-lms-backend` on 127.0.0.1:4400 and `battechno-lms-frontend` on 127.0.0.1:8080 behind host Nginx |
| API | Same-origin `/api` |
| Deployed revision | `54db37d`, inferred from production assets and migration history |
| Render | `lms-7txx.onrender.com` still responds. It lacks routes added on 2026-12-03, so it is not following `main`. |
| Automatic deployment | No GitHub deployments or webhooks were found. Render's own auto-deploy setting could not be inspected. |

SSH access to the VPS was refused and no deployment password was available.

## Deployment procedure

1. Merge the release pull request with a merge commit.
2. On the VPS, record the current revision and tag the running images for rollback.
3. Check out the merged commit.
4. Build with `RELEASE_REVISION=$(git rev-parse HEAD) docker compose build`.
5. Run the migration procedure in `12_PRODUCTION_MIGRATION_RESULTS.md`.
6. Start the new containers with `RELEASE_REVISION=$(git rev-parse HEAD) docker compose up -d`.
7. Confirm `/health/ready` and `/version.json` report the merged commit.
8. Inspect backend logs for startup, database, and worker errors.

## Application rollback

1. Redeploy the previously tagged images or rebuild `54db37d`.
2. The old startup command was verified against the migrated schema and reports no pending migrations.
3. If any task was assigned HYBRID, AUTOMATED, or LIVE after release, the old application cannot read those values. Reassign such tasks to MANUAL before rolling back.
4. The database stays on the migrated schema.

## Database recovery

Use `11_NEON_RECOVERY_POINT.md` only when an application rollback is insufficient and the owner authorizes it.
