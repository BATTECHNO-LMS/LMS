# 09 — WDAC diagnostics

## Blocked executable

| Field | Value |
|---|---|
| Executable | `flutter_tester.exe` (host VM unit-test runner) |
| Path | `D:\LMS\qa\phase-08b\runtime\flutter\bin\cache\artifacts\engine\windows-x64\flutter_tester.exe` |
| SHA256 | `47DCBD2BF2D35EDC9FDA71934815B883903EDA251FD3F4BE44D2668C67CD98B6` |
| Bytes | 40337408 |
| SDK origin | Flutter 3.50.1 stable (`ae9b586f34`), Dart 3.14.0 |
| Effect | Host `flutter test` blocked |
| Emulator `integration_test` | **Not blocked** — suite **PASS** (`All tests passed!`) |

## Policy signals

| Signal | Observation |
|---|---|
| Smart App Control | VerifiedAndReputablePolicyState = 1 |
| Typical CodeIntegrity events | 3033 / 3077 associated with blocked unsigned/untrusted binaries |
| WDAC disabled by this engagement | **NO** |

## Approved owner/admin action (allowlist only)

1. Allowlist the exact path + SHA256 above (or a signed-publisher rule if org policy supports it).
2. Re-run `flutter test` and record PASS; until then mark Flutter unit suite **BLOCKED_BY_WDAC** (not PASS).

Do not disable WDAC or Smart App Control for this project.
