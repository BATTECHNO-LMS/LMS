# 10 — Security and Credential Status

## Historical Neon credential exposure

| Item | Finding |
|---|---|
| Location | `backend/env.example`, committed in `e4f58d6` on 2026-06-08 |
| Endpoint | `ep-spring-brook-amewymzq-pooler.c-5.us-east-1.aws.neon.tech` |
| Role | `neondb_owner` |
| Database | `neondb` |
| Relation to production | Different endpoint and different password from the current production database |
| Current file | Replaced with a placeholder |
| Rotation status | Not verified |

The exposed credential was not used to authenticate. No Neon console or API access was available to confirm whether it was rotated or revoked. This remains a release blocker.

### Dependent services

- Any service still using the `ep-spring-brook-amewymzq` endpoint.
- The legacy Render service `lms-7txx.onrender.com`, which is still running and reports a database connection. Its database target could not be inspected.
- The production VPS uses a different endpoint and is not expected to depend on this credential. Confirm this in the Neon console before rotating.

### Rotation procedure

1. In the Neon console, locate the project that owns `ep-spring-brook-amewymzq`.
2. Identify every consumer of that endpoint, including the Render service environment.
3. If the project is unused, delete it or disable the role. Otherwise reset the `neondb_owner` password.
4. Update `DATABASE_URL` for each consumer, including Render if applicable, and redeploy those consumers.
5. Verify `/health/ready` on each consumer and confirm the Neon console shows the new password timestamp.
6. Record the rotation date and the affected endpoint.

Rollback: a reset password cannot be restored. If a consumer fails, correct its connection string with the new password and redeploy. If the production VPS were ever involved, update `/root/BATTECHNO_LMS/backend/.env` and recreate the backend container.

## Secret scanning

Gitleaks CLI 8.24.3, pinned by SHA-256, scans the current tree and full history. The current tree is clean. History contains only the known exposure above, which is reported as a warning. Any other finding fails.

## Dependency audit

Backend: 10 high and 2 moderate advisories, no critical. The high findings are the Puppeteer browser-download chain and Zod 3. Production uses the system Chromium and skips the Puppeteer download. Fixes require major upgrades.

Frontend: 1 critical (Vite 5 development server), 2 high (React Router 6, Zod 3), and 2 moderate. Vite is used only for development and builds and is not shipped. Vite 6.4.6 was trialed successfully in a separate checkout and is the recommended follow-up.

## Authorization changes

- Course management endpoints require course staff roles.
- Admission administration requires a super admin.
- Evaluation usage summary requires a super admin.
- Cross-institution access is covered by `trainingCourseManagement.integration.test.js`.
