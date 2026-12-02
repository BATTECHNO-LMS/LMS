# 12 — Final build and checksums

## Build actions

- Frontend `npm run build` (Vite production) after CLS CSS fixes
- Prisma client used against disposable test configuration (no `db push`)
- Backend isolated unit suite executed (syntax/runtime load OK)
- Dist SHA256 manifest regenerated: `manifests/dist-sha256.txt` (575 hashed files at last regeneration; regenerate after final CLS build if hashes drifted)

## Candidate identity

- HEAD: `30e78ee99ed37fb4f02e074da44d20e99be0ba53` (`manifests/HEAD.txt`)
- Working tree inventory: `manifests/working-tree-inventory.txt`
- Stale Phase 8A dist checksums are **not** used as final evidence

## Residual

- Package/lockfile consistency: backend `package.json` / lockfile dirty from prior phases — no unrelated upgrades performed this phase
- Production Docker build inputs: not fully validated this cycle (DOCKER-HOST residual)
- Secret/test-only scan of runtime artifacts: QA email sink and Phase 8B scripts remain under `qa/` only

**FINAL-BUILD: ADVANCED** — fresh dist produced; keep checksum file aligned with the exact last build before owner approval.
