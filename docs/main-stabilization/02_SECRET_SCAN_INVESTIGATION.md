# 02 — Secret scan investigation

Secret values are intentionally omitted.

## Why the remote job failed

Remote job `secret-scan` on `fc3c990` failed before scanning:

- Log line: organization repositories require a Gitleaks license.
- Error: missing `GITLEAKS_LICENSE`.
- No file findings were produced by GitHub Actions.

The scanner was not disabled. The workflow now installs the open-source Gitleaks CLI `v8.24.3` and runs `gitleaks detect` with `--redact`.

## Local scan of the original tree

Command:

```bash
gitleaks detect --source . --config .gitleaks.toml --redact
```

Initial history scan reported 8 findings. After classification, the genuine credential and the false positives were separated.

### Genuine credential

| Field | Detail |
|---|---|
| File | `backend/env.example` |
| Current and historical line | `DATABASE_URL` |
| First commit still containing it | `e4f58d6` (2026-06-08) |
| Still present at | `fc3c990` and every later `main` revision inspected |
| Service | Neon PostgreSQL |
| Role name | `neondb_owner` |
| Host class | Neon pooler in `us-east-1` (`ep-spring-****`) |
| Exposure | Public GitHub repository history and the checked-in example file |
| Still active? | Not verified. Connecting to Neon was forbidden. Treat as potentially active. |

This host is not the same endpoint named in older production latency notes (`us-east-2`). That does not make the committed password safe.

Working-tree remediation: the example URL was replaced with `postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require`. The password is no longer in the current file.

History still contains the credential. A history scan with the new rule `database-url-with-password` reports 1 remaining finding at `backend/env.example` line 4, commit `e4f58d6`.

### False positives

| Location | Category | Why it is not a live secret |
|---|---|---|
| `backend/prisma/baselines/empty_init_v1.manifest.json` | generic-api-key | SHA-256 migration checksums |
| `backend/src/modules/fieldTraining/fieldTraining.policy.service.js` | generic-api-key | Policy identifier `LEGACY_WEIGHTED_V1` |
| `backend/scripts/seed-help-content.js` | generic-api-key | Help-content key `activation_delayed_48h` |
| `backend/tests/security.requestIdAndRedaction.unit.test.js` | jwt | Documented fake JWT fixture |
| `qa/phase-08b/scripts/start-embedded-postgres.mjs` | generic-api-key | Local QA fixture key, labeled non-production |
| `backend/env.example` `JWT_SECRET` | generic-api-key | Empty or placeholder value, not a credential |
| Test and QA Neon URLs | database URL | Dummy passwords of length 1–6 on example hosts |

Allowlist updates are limited to those false positives and the new placeholder URL. The historical Neon URL is not allowlisted.

## Local scan after remediation

| Scan | Result |
|---|---|
| Working tree, `--no-git` | PASS, no leaks |
| Full git history | FAIL, 1 finding: historical Neon URL |

## Required owner actions

1. Rotate the Neon password for role `neondb_owner` on the exposed `us-east-1` endpoint. Do this in the Neon console. Do not paste the new password into chat or into `backend/env.example`.
2. Confirm whether that endpoint is still in use. If it is unused, disable or delete it after rotation.
3. Authorize a Git history rewrite if the historical credential must disappear from clones. History rewrite was not performed.
4. After rotation, re-run the history scan. Until then, secret-scan cannot honestly pass on a full-history checkout.

## What was not done

- Secret scanning was not disabled.
- The genuine historical finding was not suppressed.
- No credential was printed in this report.
- Production Neon was not contacted.
