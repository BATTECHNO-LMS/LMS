# 02 — Android build and emulator results

## Toolchain

| Component | Value |
|---|---|
| Flutter | 3.50.1 @ `qa/phase-08b/runtime/flutter` |
| JDK | Microsoft OpenJDK 17.0.16 @ `qa/phase-08c/runtime/jdk` |
| Android SDK | `qa/phase-08c/runtime/android-sdk` (platforms 34–36) |
| AVD | `EPROJECTO_API35` (google_apis/x86_64, API 35) |
| Host hypervisor | Hyper-V / hypervisor detected |

## APK

| Item | Result |
|---|---|
| Debug APK build | **PASS** |
| Isolated API dart-define | `http://10.0.2.2:4008` |
| Install on emulator | **PASS** |
| SHA256 | `0535B94BB80827F9E683A28268F0A99D9A98439DB0391CF79CBC12698C2904DD` |

## Emulator

| Step | Result |
|---|---|
| Launch `EPROJECTO_API35` | Started (WHPX/accel) |
| `adb devices` | `emulator-5554 device` |
| Boot completed | Yes (waited for `package` service) |
| Unrelated emulators | Not stopped/modified |

## Launch crash then fix

Initial launch: `ClassNotFoundException: com.battechno.lms.MainActivity` (wrong Kotlin package). After relocation → **MainActivity focused, login UI rendered**.

Evidence: `evidence/runtime-app.png`, `evidence/runtime-crash-logcat.txt`, `evidence/runtime-ui3.xml`.
