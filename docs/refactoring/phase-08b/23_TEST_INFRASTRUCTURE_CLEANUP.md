# 23 — Test infrastructure cleanup

## Inventory (Phase 8B owned)

| Resource | Location / identity |
|----------|---------------------|
| Embedded PG process | `qa/phase-08b/scripts/start-embedded-postgres.mjs` (background) |
| Data dir | `qa/phase-08b/pgdata/` |
| State / env / marker | `qa/phase-08b/state/` (credentials gitignored) |
| Runtime npm | `qa/phase-08b/runtime/node_modules/` |
| Uploads | `qa/phase-08b/uploads/` (if created) |

## Cleanup procedure (owner-operated)

1. Stop the Node process running `start-embedded-postgres.mjs` (SIGINT/SIGTERM).
2. Optionally delete only `qa/phase-08b/pgdata/` and `qa/phase-08b/state/phase8b.env` after evidence archival.
3. Do **not** docker system prune / volume prune (Docker was not used successfully).
4. Do not delete unrelated containers/volumes/emulators.

Sanitized evidence retained under `docs/refactoring/phase-08b/`.
