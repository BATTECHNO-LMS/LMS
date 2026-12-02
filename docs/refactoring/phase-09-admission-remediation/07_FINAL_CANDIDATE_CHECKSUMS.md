# 07 — Final candidate checksums

Measured after Gradle/CMS/MainActivity remediations.

Source: `manifests/final-candidate-checksums.json`

| Path | SHA256 | Bytes |
|---|---|---:|
| `backend/prisma/schema.prisma` | `9B2C785702ED7AC7A6E0DC12CD4DD…` (full in JSON) | see JSON |
| `mobile/.../gradle-wrapper.properties` | `594A00250EF7A36609A01F3263BF5…` | see JSON |
| `mobile/.../settings.gradle.kts` | `815F612157AB01B68BC45108946C9…` | see JSON |
| `mobile/.../app/build.gradle.kts` | `F3E82FFBF92B31EB8B932C8067B0F…` | see JSON |
| `mobile/.../gradle.properties` | `F4E317E5AFEA0A23884B268E849D7…` | see JSON |
| `MainActivity.kt` (`com.battechno.lms`) | `B46C584E9B595126E2B4735F65B16…` | see JSON |
| `app-debug.apk` (isolated API define) | **`0535B94BB80827F9E683A28268F0A99D9A98439DB0391CF79CBC12698C2904DD`** | see JSON |

## Git identity

- HEAD: `30e78ee99ed37fb4f02e074da44d20e99be0ba53`
- Dirty paths (approx): **175** (includes this remediation + prior accumulated changes)
- Commits/pushes: **NONE**

## Secrets

Checksums exclude `.env`, Phase 8B credentials, and production secrets.
