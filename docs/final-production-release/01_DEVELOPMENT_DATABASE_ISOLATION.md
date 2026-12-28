# 01 — Development Database Isolation

## Incident

The local development API was connected to the production Neon database. `backend/.env` contained the production connection string while `NODE_ENV` was `development`, and nothing in the application checked the database target.

The local API process and its in-process workers were stopped. No other process was stopped. `https://eprojecto.com/health/ready` continued to report `ready` with the database connected.

## Controls

| Risk | Control |
|---|---|
| Development server reaches Neon | `backend/src/config/databaseGuard.js` allows a remote host only for the production server entrypoint with `NODE_ENV=production`. Watch mode is excluded. |
| Test processes reach production | Test processes are detected from `NODE_ENV=test`, `NODE_TEST_CONTEXT`, isolation markers, `--test`, and `tests/` entry files. They may only use loopback databases. |
| Test workers process production jobs | Workers share the guarded Prisma client in `backend/src/config/db.js`. |
| Seed scripts modify production | `seed*.js` and `cleanup-*` scripts are always restricted to loopback databases. |
| Inherited variables bypass guards | `ALLOW_REMOTE_TEST_DATABASE` and `ALLOW_NEON_TEST_DATABASE` no longer permit Neon. Remote hosts are refused by the shared client regardless. |
| Dotenv fallback loads production | Development loading of `backend/.env` drops non-loopback `DATABASE_URL` and `DIRECT_URL`. An empty URL resolves to an unreachable local placeholder, so Prisma cannot load one implicitly. Test processes skip dotenv. |
| Bare clients in scripts | Scripts and tests use `GuardedPrismaClient`. |
| Prisma CLI against production | `prisma:migrate`, `prisma:deploy`, `prisma:status`, and `prisma:studio` run through `scripts/prisma-local.js`. |
| Test notifications reach users | Test processes clear `RESEND_API_KEY` and disable Firebase push. Integration and unit preloads also clear AI, storage, GitHub, and YouTube credentials. |
| Tunnelled remote database | A development server verifies `current_database()` and refuses servers exposing `neon.tenant_id`. |

Refusals use the code `DATABASE_GUARD_REFUSED` and never include credentials.

## Local environment

`backend/.env` now targets an isolated local PostgreSQL database with synthetic records, mock email, and local storage. The former production values are kept in the gitignored `backend/.env.production.local` for controlled release preparation only.

## Production maintenance scripts

An operator who must run one maintenance script against production sets `NODE_ENV=production` and names that script in `EPROJECTO_PRODUCTION_MAINTENANCE_SCRIPT`. Seed and test processes remain excluded.

## Verification

`backend/tests/releaseSafety.unit.test.js` and `backend/tests/testDatabaseGuard.test.js` cover these controls, including a child process with inherited remote settings.
