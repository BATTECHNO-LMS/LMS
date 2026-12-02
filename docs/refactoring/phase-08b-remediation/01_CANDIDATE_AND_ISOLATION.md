# 01 — Candidate and isolation

## Candidate

- HEAD: `30e78ee99ed37fb4f02e074da44d20e99be0ba53`
- Dirty inventory: `manifests/working-tree-inventory.txt` (~164 paths)
- Effective candidate = HEAD + dirty tree (auth context fix, CLS CSS, Phase 8B-R QA tooling, schema `@@map`)

## Isolation verification (reconfirmed)

- Marker: `qa/phase-08b/state/ownership-marker.json` — project `eprojecto-phase8b`, database `eprojecto_phase8b_test`, port `55432`, runId `4fdbfdda2a20ef7e`
- Process listening on `127.0.0.1:55432` (embedded PostgreSQL 16.16)
- Negative controls: **9/9 PASS** (`qa/phase-08b/scripts/negative-controls.cjs`)
- Production Neon / `ALLOW_NEON_TEST_DATABASE` rejected
- Phase 5 mock harness preserved
- Second database `eprojecto_phase8br_upgrade` on the same approved instance for upgrade-path only

## Status

**P5-ISO: CLOSED for local disposable certification** (production still N/A).
