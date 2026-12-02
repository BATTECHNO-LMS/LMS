# 06 — Generated artifact hygiene

## Classification

| Path | Class | Action taken |
|------|-------|--------------|
| `frontend/dist` | Reproducible build | gitignore strengthened; not deleted from disk (local measure artifact) |
| `backend/tmp` | Generated | gitignore + watcher exclude |
| `coverage` / `.nyc_output` | Generated | gitignore |
| `qa-artifacts/**` traces/videos | Generated evidence | already ignored; Vite watch exclude added |
| `playwright-report` / `test-results` | Generated | gitignore |
| `storage/` / `uploads/` | Persistent user data | **PROTECTED** — ignore/watch only |
| `deployment-backups` (server) | Ops | N/A local |

## No deletion of

- User uploads
- Deployment rollback packages
- Authored docs
- Templates / fonts

## IDE / watchers

- `frontend/vite.config.js` — expanded `server.watch.ignored`
- `.vscode/settings.json` — project `files.watcherExclude` + `search.exclude` (new)
