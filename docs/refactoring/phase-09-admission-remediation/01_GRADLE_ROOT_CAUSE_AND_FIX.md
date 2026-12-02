# 01 — Gradle root cause and fix

## Root cause (first meaningful error)

Flutter 3.50.1 `DependencyVersionChecker` rejects the project toolchain:

```
Error: Your project's Gradle version (8.14.0) is lower than Flutter's minimum
supported version of 9.3.1.
```

Source: `qa/phase-08b/runtime/flutter/.../DependencyVersionChecker.kt`

| Dependency | Previous | Flutter error minimum | Applied |
|---|---|---|---|
| Gradle wrapper | 8.14.0 | 9.3.1 | **9.3.1** |
| Android Gradle Plugin | 8.11.1 | 9.1.1 | **9.1.1** |
| Kotlin Gradle Plugin | 2.2.20 | 2.4.10 | **2.4.10** |

Skip-validation previously failed later on AGP DSL incompatibility — not a valid long-term bypass.

## Secondary blockers encountered after the upgrade

1. **Deprecated `kotlinOptions` / AGP 9 DSL** — migrated `app/build.gradle.kts` to `kotlin { compilerOptions { jvmTarget } }`.
2. **Missing `android/key.properties`** — release signing made conditional so debug APK certification can proceed; release/Play still requires keystore.
3. **Kotlin incremental cache across drive roots** (`C:\...Pub\Cache` vs `D:\LMS`) — set `kotlin.incremental=false`.
4. **`file_picker` hardcoded `compileSdk 34`** while lifecycle plugin requires 36 — local pub-cache patch `34 → 36` (snapshot saved). Prefer upgrading `file_picker` later.
5. **`MainActivity` package mismatch** — Kotlin lived in `com.battechno.battechno_lms_app` while `applicationId`/`namespace` is `com.battechno.lms`, causing `ClassNotFoundException` at launch. Relocated to `com.battechno.lms.MainActivity`.

## Result

`flutter build apk --debug --dart-define=API_BASE_URL=http://10.0.2.2:4008` → **SUCCESS**.

Evidence: `evidence/flutter-build-apk8.log`, APK SHA256 in `manifests/final-candidate-checksums.json`.
