# 07 — Implemented fixes

Nothing was committed, pushed, merged, or deployed. `eprojecto-v2` was not modified. No historical migration was edited.

## Files changed

| File | Change |
|---|---|
| `.github/workflows/ci.yml` | Replaced licensed Gitleaks Action with Gitleaks CLI. Removed `continue-on-error` from dependency-audit so high findings fail the job. |
| `.gitleaks.toml` | Allowlisted confirmed false positives. Added a rule for Neon URLs with long embedded passwords. |
| `backend/env.example` | Removed the committed Neon credential. Restored a placeholder database URL and the documented local JWT placeholder. |
| `backend/package.json` | Added the legacy portal test to `test:unit`. Updated puppeteer, zod, and overrides. |
| `backend/package-lock.json` | Lockfile updated by the audit and targeted installs. |
| `backend/tests/institutionPortal.unit.test.js` | Updated BUG-013 assertion to the current portal rule. Updated non-RFC UUID fixtures. |
| `backend/tests/users.validation.test.js` | Updated non-RFC UUID fixtures for Zod 4. |
| `backend/tests/fieldTraining.integration.test.js` | Assessment deadlines, hours, professional ratings, letter denial code, RFC UUID for the cross-university check. |
| `frontend/package.json` | Vite 6.4.6, React Router 7.18.8, Zod 4.6.7, removed unused `xlsx`. |
| `frontend/package-lock.json` | Lockfile updated accordingly. |

## Commands used

```bash
# backend unit
cd backend && npm run test:unit

# empty database
npm run db:validate-baseline
npm run db:prove-empty-migrate-fails
npm run db:init-empty
npm run prisma:status
npm run db:verify-schema
npm run db:verify-empty-migration-counts
npm run db:prove-baseline-cutoff
npm run seed:catalog
npm run seed:test-accounts
npm run test:integration

# audits
npm audit --audit-level=high

# secrets
gitleaks detect --source . --config .gitleaks.toml --redact

# frontend
cd frontend && npm run test:unit && npm run build
```

## Intentionally not changed

- Historical Prisma migrations
- Production database
- PR #8
- Version 2 tree
