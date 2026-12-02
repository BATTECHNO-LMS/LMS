# 08 — Android toolchain compatibility

| Component | Value |
|---|---|
| Flutter | 3.50.1 |
| Dart | 3.14.0 |
| Gradle | 9.3.1 |
| AGP | 9.1.1 |
| Kotlin | 2.4.10 |
| JDK | 17.0.16 |
| compileSdk / targetSdk | 36 |
| minSdk | 24 (Flutter default) |

## MainActivity package correction

- Relocated to `com.battechno.lms.MainActivity` to match `applicationId`/`namespace`.
- **Unchanged:** applicationId `com.battechno.lms`, signing config shape, permissions, no Firebase options added.

## Mobile source deltas this certification

- Login sends `portalType: UNIVERSITY`
- Integration keys on login fields
- `INTEGRATION_TEST` dart-define allows Google Fonts runtime fetch in tests only
