# 09 — Flutter runtime results (MOBILE)

## Environment

| Prerequisite | Status |
|--------------|--------|
| Flutter on PATH | Not required for this run (dedicated SDK used) |
| Dedicated SDK | **INSTALLED** — Flutter **3.50.1** / Dart **3.14.0** at `qa/phase-08b/runtime/flutter` |
| SDK archive | `flutter_windows_3.50.1-stable.zip` (1 869 410 092 bytes) |
| SHA256 | `33c1e3d4dd08f1136ddb9c7976cfd2b0ab20296f1565b78ba176a4cbb4e140eb` (**match**) |
| Android SDK / `ANDROID_HOME` | **Not found** — owner install required |
| JDK / `JAVA_HOME` | **Not found** — owner install required |
| Emulator (dedicated EPROJECTO AVD) | **Not available** |
| Visual Studio (Windows desktop) | Not installed |
| Chrome (web tooling only) | Available — **not** treated as mobile runtime evidence |
| iOS | Not applicable on this Windows host |

## What was executed

| Step | Result |
|------|--------|
| `flutter --version` | PASS — 3.50.1 stable (`ae9b586f34`) |
| `flutter doctor -v` | Issues: Android toolchain missing; VS missing; Flutter/Dart not on PATH (expected for dedicated dir) |
| `flutter pub get` | PASS (exit 0) |
| `flutter analyze` | Exit 1 — **174 info**, **0 warning**, **0 error** (Material → `material_ui` deprecation notices under Flutter 3.50; no blocking errors) |
| `flutter test` | **PASS — 179/179** (exit 0); log: `evidence/flutter_unit_test.txt` |
| Android APK / emulator boot / login / FT / attendance against local Express+PG | **NOT RUN** — blocked by missing JDK + Android SDK |
| iOS device/simulator | **NOT RUN** |

Production mobile configuration was **not** modified. No publish attempted.

## Runtime verdict

**Device/emulator runtime: BLOCKED** (missing Android SDK + JDK).

Static analysis and host unit tests are **not** sufficient to close MOBILE under Phase 8B-R rules.

## Owner actions required for MOBILE closure

1. Install a compatible JDK and set `JAVA_HOME`.
2. Install Android SDK (Studio or command-line tools); set `ANDROID_HOME` / `ANDROID_SDK_ROOT`.
3. Accept licenses; install platform-tools, a system image, and create a dedicated **EPROJECTO** AVD (do not reuse unrelated emulators).
4. Point the app at the isolated local Express API + disposable PostgreSQL only (no production).
5. Re-run the mandated runtime matrix: build, startup, login, session restore, dashboard, Field Training, attendance, assessments, recorded lectures, notifications, file handling, logout, network recovery.

## Release impact

**MOBILE: OPEN / BLOCKED by host Android toolchain.** Web readiness must remain separate. Any web-only release exception requires explicit owner approval. Risk to existing production mobile clients remains untested against this candidate on device.
