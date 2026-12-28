# 11 — Neon Recovery Point

## Status

No recovery point was created. Neon CLI and API access were unavailable in this environment, so production migration was blocked.

| Item | Value |
|---|---|
| Project | `rapid-hill-04093195` |
| Production branch | `br-icy-hill-ajknz6pm` |
| Timeline | `7cfe183255b223ee9200cd19c6957168` |
| Database size | About 123 MB |
| Restore window | Unknown. Read it from the Neon project settings. |

The schema-only export used for rehearsal is not a data backup.

## Procedure before migration

1. Confirm the project's history retention window in Neon settings.
2. Create a branch from `br-icy-hill-ajknz6pm` named `pre-release-<date>` without a compute endpoint, or record a restore timestamp and LSN.
3. Verify the recovery branch exists and its parent is the production branch.
4. Record the branch identifier, timestamp, and LSN.
5. Do not connect development applications to the recovery branch.

## Restoration

1. Stop writes by stopping the backend container.
2. Preserve the current state as a separate branch.
3. Restore the production branch to the recovery point through the Neon console.
4. Writes made after the recovery point are lost on the restored branch. Reconcile them from the preserved branch before reopening.
5. Obtain explicit owner authorization before any restore that discards transactions.
