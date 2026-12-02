# 09 — Final admission remediation report

## Final decision

# `REQUIRES_SPECIFIC_OWNER_ACTION`

Technical blockers that could be fixed without production access were addressed. Remaining gates require explicit owner decisions before Phase 9 re-admission can succeed.

## Gradle root cause

Flutter 3.50.1 requires Gradle **≥9.3.1**, AGP **≥9.1.1**, Kotlin **≥2.4.10**. Project had Gradle 8.14 / AGP 8.11.1 / Kotlin 2.2.20.

## Android APK result

**PASS** — debug APK built and installed.  
SHA256: `0535B94BB80827F9E683A28268F0A99D9A98439DB0391CF79CBC12698C2904DD`

## Emulator result

**PASS** — `EPROJECTO_API35` reached `device` state (`emulator-5554`).

## Android runtime result

**PARTIAL**

- Startup + Arabic login UI: **PASS** (`runtime-app.png`)
- Authenticated UI matrix (dashboard/FT/tasks/…): **not completed** — Flutter ignores reliable `adb input` / AVD clipboard unavailable
- Isolated API contract smoke: **9/9 PASS** including CMS chrome endpoints without P2022

## Exact Prisma enum diff (P8B-SCHEMA-001)

Mapping-only:

```diff
 enum help_content_status {
   DRAFT
   PUBLISHED
   ARCHIVED
+
+  @@map("content_publish_status")
 }
```

Owner approval recorded: **NO**

## CMS schema drift root cause

Prisma models drifted from migration `20260729120000_content_help_cms` via renamed fields and missing columns/types.

- Mapping corrections applied in `schema.prisma`
- Physical ALTERs verified **only** on disposable PG
- Production physical modification: **REQUIRED for full CMS parity**, **NOT executed**

## Physical database modification required?

| Scope | Required? |
|---|---|
| P8B-SCHEMA-001 enum map | **NO** |
| CMS rename fields (`@map`) | **NO** |
| Missing CMS columns / `managed_popup_status` type | **YES** (owner-authorized migration later) |

## Final test counts (this session)

| Suite | Result |
|---|---|
| Frontend unit | **252/252 PASS** |
| Isolation negative controls | **9/9 PASS** |
| CMS compatibility | **8/8 PASS** |
| Mobile/API smoke | **9/9 PASS** |
| Flutter unit re-run | **BLOCKED** (WDAC blocked `flutter_tester.exe`); prior 8C **179/179** |
| FT 31/31, Browser 9/9 | Preserved from Phase 8C (not re-run) |

## Final candidate checksums

See `07_FINAL_CANDIDATE_CHECKSUMS.md` / `manifests/final-candidate-checksums.json`.

## Remaining release blockers

1. **Owner ack** — P8B-SCHEMA-001 mapping statement  
2. **Owner authorize** — CMS physical SQL for production (draft in `scripts/apply-cms-physical-disposable.cjs`)  
3. **Mobile UI matrix** — scoped exception **or** integration_test follow-up authorization  
4. **Production migration checkpoint** — Phase 9 preflight only  

## Safety

- Production access: **NO**
- Deployment performed: **NO**
- Git commits/pushes: **NO**
- Production migrations/schema changes: **NO**
- Real emails/notifications: **NO**
- Mobile publish: **NO**
