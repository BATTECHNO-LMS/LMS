# 10 — Final regression results

| Gate | Result | Notes |
|---|---|---|
| Frontend tests | **252/252 PASS** | vitest |
| Isolation negative controls | **9/9 PASS** | |
| CMS compatibility (local) | **8/8 PASS** | prior admission + tenant suite |
| CMS migration scenarios A–D | **PASS** | disposable DBs |
| CMS tenant security | **8/8 PASS** | |
| Android APK build | **PASS** | debug APK for integration |
| Android authenticated UI integration | **PASS** (+1) | EPROJECTO_API35 → :4008 |
| Mobile API smoke | **9/9 PASS** | prior admission baseline retained |
| Flutter unit tests | **BLOCKED_BY_WDAC** | flutter_tester.exe |
| Field Training lifecycle | **31/31** | prior verified; not reclaimed as new this pass |
| Browser E2E | **9/9** | prior verified; not reclaimed as new this pass |
| Prisma generate | **PASS** | |
| Production SQL | **NO** | |
| Deployment | **NO** | |

Fresh hashes: see `11_FINAL_CANDIDATE_CHECKSUMS.md`.
