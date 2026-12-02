# 14 — Final release blocker register

| ID | Status | Evidence | Remaining risk | Release impact |
|----|--------|----------|----------------|----------------|
| P5-ISO | **CLOSED (local)** | marker + 9/9 negctrl + loopback PG | Production isolation N/A here | Local cert OK |
| SEC-AUTH | **CLOSED** | core-runner SEC-AUTH 15 cases; email sink | Broader session expiry matrix | Critical blocker cleared on disposable PG |
| TENANT-E2E | **CLOSED** | core-runner + integration-core; no exposure | Institution deep matrix residual | Critical blocker cleared for executed matrix |
| FT-LIFECYCLE | **PARTIAL** | 20/20 extended + core FT | Completion letter / full scoring components | High — workflow advanced, terminal incomplete |
| MOBILE | **OPEN / BLOCKED (runtime)** | SDK 3.50.1 installed+SHA256 OK; analyze 0 errors; unit 179/179; **no** Android/JDK/emulator | Device matrix still missing | High — separate from web; owner must install Android toolchain |
| P8A-NET-001 | **OPEN (justified partial)** | median 29 APIs; budget narrative | Fan-out still high vs old ceiling 12 | Med UX |
| P8A-CLS-001 | **OPEN (improved)** | 0.209 → 0.115; target 0.1 | Remaining hydrate shifts | Med UX |
| P8B-SCHEMA-001 | **FIXED + OWNER REVIEW** | schema-map-evidence.json | Mapping-only; needs owner ack | High until reviewed |
| DOCKER-HOST | **MITIGATED** | embedded PG substitute | Deploy path differs from Docker | Med ops |
| UPGRADE-PATH | **CLOSED (synthetic checkpoint)** | upgrade-path.json 68 mig | Exact prod checkpoint unknown | Med — deploy gate remains |
| FINAL-BUILD | **ADVANCED** | fresh Vite dist + sha256 | Align checksums to last byte | Required before Phase 9 |

No critical issue was downgraded to obtain PASS.
