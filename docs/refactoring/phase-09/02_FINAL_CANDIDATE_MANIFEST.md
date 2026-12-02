# 02 — Final candidate manifest

## Identity (inspection only — not frozen for deploy)

| Field | Value |
|-------|-------|
| Branch | `main` (tracks `origin/main`) |
| HEAD | `30e78ee99ed37fb4f02e074da44d20e99be0ba53` |
| Dirty paths | **~170** |
| Effective candidate | HEAD + dirty tree (not HEAD alone) |
| Release ID | **not assigned** — admission failed |

## Artifact freeze

**Not performed.** Immutable release packaging is withheld until admission gates pass.

Phase 8C checksums remain reference-only:
- `docs/refactoring/phase-08c/manifests/dist-sha256.txt`
- `docs/refactoring/phase-08c/manifests/phase8c-source-sha256.txt`
