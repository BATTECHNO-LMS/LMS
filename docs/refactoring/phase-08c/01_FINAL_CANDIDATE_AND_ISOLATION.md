# 01 — Final candidate and isolation (Phase 8C)

## Candidate
- HEAD: `30e78ee99ed37fb4f02e074da44d20e99be0ba53`
- Dirty paths: **~170** (effective candidate = HEAD + dirty tree)
- Rollback snapshots: `snapshots/` (CLS/dashboard sources)

## Isolation
| Check | Result |
|-------|--------|
| PG | 16.16 @ `127.0.0.1:55432` / `eprojecto_phase8b_test` |
| Marker | runId `4fdbfdda2a20ef7e` |
| Negctrl | **9/9 PASS** |
| Production | Blocked |

**P5-ISO: CLOSED** (local disposable).
