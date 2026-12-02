# 07 — Android integration test results

## Configuration

- Device: `EPROJECTO_API35` / `emulator-5554`
- Build defines: `API_BASE_URL=http://10.0.2.2:4008`, `APP_ENV=development`, `INTEGRATION_TEST=true`
- Backend: disposable Express `:4008` + PG `55432`
- Framework: Flutter `integration_test`
- Evidence: `evidence/android-integration4.log`

## Outcome

**PASS** — `All tests passed!` (+1)

Observed authenticated traffic (200):

- `POST /api/auth/login` (with `portalType: UNIVERSITY`)
- `GET /api/auth/me`
- `GET /api/v1/student/field-training/my-applications`
- `GET /api/v1/notifications`
- `GET /api/v1/student/field-training`
- progress / tasks / assessments / sessions / courses

Covered in test: startup, Arabic login keys, invalid login stays, valid login navigates away, soft probes for FT/notifications/profile/logout labels.

## Not claimed

- iOS runtime
- Store publish
- Full offline/network-chaos automation beyond live API success
