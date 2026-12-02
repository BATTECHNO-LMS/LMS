# 09 — Final build checksums

## Build
- Frontend production build: **PASS** (`evidence/frontend-final-build.log`)
- Bundle budget: **PASS**
- Asset budget: **PASS**
- Prisma generate: **EPERM** on Windows query engine rename while processes held the DLL (client already present from prior generate); not treated as schema failure

## Manifests
- `manifests/dist-sha256.txt` — fresh SHA256 for `frontend/dist/**`
- `manifests/phase8c-source-sha256.txt` — key Phase 8C source files
- Candidate HEAD: `30e78ee99ed37fb4f02e074da44d20e99be0ba53` + dirty tree (~170)

Stale Phase 8B dist checksums must not be reused; this phase regenerated dist.
