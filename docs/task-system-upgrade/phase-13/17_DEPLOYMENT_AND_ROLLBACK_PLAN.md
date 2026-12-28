# Production Deployment and Rollback Plan

**Status**: Prepared only. Not executed. Requires explicit owner authorization.

## 1. Pre-Deployment Prerequisites

- Take a full logical backup (`pg_dump`) / Neon branch snapshot before any migration.
- Verify required environment variables: `DATABASE_URL` (TLS-enforced), `JWT_SECRET`, `MFA_ENABLED`, `EMAIL_PROVIDER`, storage/R2 credentials, and feature flags (`FT_CODE_EXECUTION_WORKER_URL` unset unless a hardened worker is provisioned).
- Keep paid AI providers and automated code execution disabled unless explicitly authorized.

## 2. Database Migration Sequence

1. Run `npx prisma migrate status` against a staging clone of production.
2. Execute `npx prisma migrate deploy` to apply pending additive migrations (`20261221180000` through `20261221310000`).
3. Verify zero failed migrations and confirm legacy records (`field_training_tasks`, `field_training_task_submissions`, `field_training_completion_letters`) remain intact.

## 3. Deployment Sequence

1. Build frontend (`npm run build`) and deploy `frontend/dist`.
2. Deploy backend (`npm run start`) with Prisma client generated (`npx prisma generate`).
3. Run post-deployment smoke checks: `GET /health`, university login, student task list, admin task analytics, and `GET /api/v1/onboarding/active`.

## 4. Rollback Procedure

- **Application rollback**: Redeploy previous backend/frontend release artifact. Because all Phase 01–13 migrations are additive (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`), the previous application version remains schema-compatible.
- **Database rollback**: Restore pre-deployment Neon snapshot/branch only if data corruption occurs; do not run destructive `DROP` statements in production.
