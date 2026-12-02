# 05 — Flutter environment and Android runtime (Gates D/E)

## SDK / toolchain (dedicated dirs only)
| Component | Status |
|-----------|--------|
| Flutter | **3.50.1** @ `qa/phase-08b/runtime/flutter` (SHA256 verified prior phase) |
| JDK | **Microsoft OpenJDK 17.0.16** @ `qa/phase-08c/runtime/jdk` |
| Android SDK | Dedicated @ `qa/phase-08c/runtime/android-sdk` (platforms 35+36, build-tools, platform-tools, emulator) |
| AVD | **EPROJECTO_API35** created |
| `flutter doctor` | Android toolchain √ after SDK 36; licenses accepted |
| Unit tests | **179/179 PASS** |
| Analyze | **0 error / 0 warning / 174 info** (Material→material_ui deprecations; no mass migration) |

## Android application runtime
| Step | Result |
|------|--------|
| `flutter build apk --debug` | **FAIL** — Flutter 3.50 requires Gradle **≥9.3.1**; project wrapper is **8.14.0**. Skip-validation still fails on AGP API incompatibility |
| Emulator boot | AVD launched; **no `device` online** within wait window (hypervisor/boot incomplete) |
| Device login/FT matrix | **NOT RUN** |
| iOS | **NOT RUN** (Windows host) |
| Publish | Not attempted |

## Owner actions required
1. Approve Android Gradle Wrapper upgrade **8.14 → ≥9.3.1** (and compatible AGP) for Flutter 3.50 — or pin an older Flutter matching current Gradle.
2. Confirm WHPX/hypervisor emulator boot on this host (AVD exists but did not reach `device` state).
3. Re-run device matrix against isolated local API only.

**MOBILE runtime: OPEN / BLOCKED** (build-toolchain mismatch + emulator boot). Web readiness must remain separate.
