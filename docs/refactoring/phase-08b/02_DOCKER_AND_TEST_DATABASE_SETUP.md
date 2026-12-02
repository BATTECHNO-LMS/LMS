# 02 — Docker and test database setup

## Docker preflight

| Check | Result |
|-------|--------|
| `docker` on PATH | **Missing** |
| Docker Desktop install paths | Not present |
| WSL | **Not installed** |
| winget Docker Desktop | Hung / incomplete |
| winget PostgreSQL 17 | **403 Forbidden** from EnterpriseDB CDN |
| Disk free | C: ~864 GB, D: ~992 GB |

## Authorized substitute transport

Because Docker could not be established without elevated WSL install, Phase 8B used **embedded-postgres 16.16** (`qa/phase-08b/runtime`) binding **127.0.0.1:55432** only.

| Resource | Value |
|----------|-------|
| Transport | embedded-postgres (not Docker) |
| PG version | **16.16** |
| Database | `eprojecto_phase8b_test` |
| User | `phase8b_test` (synthetic) |
| Marker table | `eprojecto_phase8b_ownership` |
| Env file | `qa/phase-08b/state/phase8b.env` (gitignored secrets) |
| Compatibility note | Exact production major version unknown without production query; PG 16 selected as supported LTS-compatible |

**Production database access: NO.**
