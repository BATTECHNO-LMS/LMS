# 03 — Mobile runtime certification

## Isolation

- Backend: disposable Express on `127.0.0.1:4008` with Phase 8B env only.
- Database: `127.0.0.1:55432` / `eprojecto_phase8b_test`.
- Emulator API: `--dart-define=API_BASE_URL=http://10.0.2.2:4008` + `adb reverse tcp:4008`.
- Negative controls: **9/9 PASS** (`evidence/negative-controls.log`).
- Production APIs/credentials: **not used**.

## Runtime matrix

| Check | Status | Evidence |
|---|---|---|
| Application startup | **PASS** | MainActivity focus; login screen screenshot |
| Login screen (Arabic RTL) | **PASS** | `runtime-app.png` |
| Login (UI automation) | **PARTIAL / BLOCKED** | Flutter fields reject reliable `adb input`; clipboard service unavailable on AVD |
| Session restoration | Not completed (depends on login UI) | — |
| Student dashboard / FT / tasks / assessments / notifications / logout | Not completed in UI | Covered at **API contract** layer below |
| Network failure recovery | Not completed in UI | — |
| Publish | **NOT attempted** | — |
| iOS | **NOT RUN** (Windows host) | — |

## Isolated API smoke (synthetic student)

Against local API only — `manifests/mobile-api-smoke.json`:

| Check | Result |
|---|---|
| `/health` | 200 |
| Login `student.a@synth-uni-a.test` | 200 + token |
| `/auth/me` | 200 |
| Student dashboard summary | 200 |
| Notifications unread | 200 |
| Announcements active | 200 (**no P2022**) |
| Popups active | 200 (**no P2022**) |
| Overall | **9/9 PASS** |

## Flutter unit re-run

Blocked on this host by Windows Application Control:

`ProcessException: An Application Control policy has blocked ... flutter_tester.exe`

Prior Phase 8C evidence remains: **179/179 PASS**. Not re-certified in this session.

## MOBILE gate status

**PARTIAL.** Build + emulator + startup certified. Authenticated end-to-end UI matrix not closed due to Flutter/adb input limitation. Owner must either:

1. Accept API-smoke + startup evidence and record a scoped exception for remaining UI steps, or  
2. Authorize a follow-up using Flutter `integration_test` / Appium (not assumed).
