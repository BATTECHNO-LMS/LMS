# 00 — Gate 1 candidate snapshot

- **HEAD:** `30e78ee99ed37fb4f02e074da44d20e99be0ba53` (`manifests/head-sha.txt`)
- **Branch:** main (dirty working tree preserved; no commit)
- **Inventory:** `manifests/working-tree-inventory.txt` (~155 paths at capture)
- **Build artifact checksums:** `manifests/dist-sha256.txt` (SHA-256 of `frontend/dist/**` after Phase 8A production build)
- **Concurrent modification control:** validation used isolated ports 4179/4188/4189; no production deploy; owner files not reverted
- **Rollback availability:** phase-00…07/05b `rollback-snapshot/` trees retained; git history at HEAD unchanged
