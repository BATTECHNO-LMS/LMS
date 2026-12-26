# 06 — Database and migration requirements

## Strategy

Institution recorded lectures stay on `training_materials` where `material_type = RECORDED_LECTURE`. Field Training tables were not reused for institution rows.

Migration: `backend/prisma/migrations/20261226180000_institution_recorded_lectures_parity/migration.sql`

Properties:

- additive
- backward compatible (`IF NOT EXISTS`)
- does not edit historical applied migrations
- does not alter Field Training recorded-lecture tables

## Schema changes

Added to `training_materials`:

- `provider`
- `provider_video_id`
- `source_type`
- `source_playlist_id`
- `source_playlist_url`
- `thumbnail_url`
- `lecture_status` default `published`

Indexes:

- partial unique `(program_id, provider, provider_video_id)` for recorded lectures with a provider video id
- program/status/sort and playlist indexes

New tables:

- `training_recorded_lecture_progress`
- `training_recorded_lecture_watch_segments`

Progress FK to lecture uses `ON DELETE RESTRICT` so historical watch evidence is not cascade-deleted with a lecture row.

## Local application

The migration was applied on disposable local PostgreSQL database `eprojecto_irl_local` at `127.0.0.1:5432`. Production Neon was not accessed from this workstation for migrate/test work.

`backend/tests/baselineManifest.test.js` pending-after-cutoff list now includes this migration.

## Production requirement

If the application is deployed, production start currently runs `prisma migrate deploy`. That would apply this additive migration to the production database. Historical production reconciliation issues remain a separate operational concern; this migration does not rewrite old migration files.

Do not run `prisma db push` or `migrate reset` against production.
