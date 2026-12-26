# 08 — Complete local CI results

These are local results on this machine. They are not GitHub Actions results. Remote CI was not re-run.

Environment:

- Node v20.20.2, matching the workflow
- npm 10.8.2
- PostgreSQL 16.16, local disposable databases
- Gitleaks 8.24.3

| Check | Local result | Notes |
|---|---|---|
| Frontend unit | PASS | 252 passed, 0 failed |
| Frontend build | PASS | No source maps. Dist secret-name scan clean. |
| Backend unit | PASS | 1429 passed, 0 failed, 3 skipped |
| Prisma validate | PASS | Dummy local URL only |
| Empty DB reproducibility | PASS | Fresh init, 68/68 migrations, cutoff proof |
| Integration tests | PASS | 8 passed, 0 failed |
| Backend `npm audit --audit-level=high` | PASS | 2 moderate `uuid` findings remain |
| Frontend `npm audit --audit-level=high` | PASS | 0 vulnerabilities |
| Gitleaks working tree | PASS | No leaks |
| Gitleaks full history | FAIL | Historical Neon URL remains in git history |
| SAST Semgrep GitHub Action | Not re-run | Last remote result on `fc3c990` was success |

## Sanitized command results

Backend unit:

```text
# tests 1432
# pass 1429
# fail 0
# skipped 3
```

Integration:

```text
# pass 8
# fail 0
```

Empty database counts:

```text
Baseline represented migrations: 27
Repository migration directories: 68
Post-cutoff migrations: 41
Final applied migrations: 68
Pending migrations: 0
Failed migrations: 0
```

## Remote status remains the old run

Until these uncommitted changes are reviewed, committed, and pushed by the owner, GitHub `main` is still `fc3c990` and the remote failing checks are unchanged.
