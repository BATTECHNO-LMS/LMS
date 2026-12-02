# 02 — Feature and module inventory

Classification uses **static** evidence only. No module is marked BROKEN without a reproduced failure.

| Module | Surfaces | Status |
|--------|----------|--------|
| Public website / landing | Home, stats, certificates verify, legal, internship journey | ACTIVE |
| Auth / login portals | 8 portal pickers, JWT session | ACTIVE |
| Registration + email OTP | Student + institution | ACTIVE |
| Password reset OTP | forgot / verify / reset | ACTIVE |
| MFA / step-up | TOTP, recovery, session list | ACTIVE |
| Session management | idle timeout, presence, sweeper | ACTIVE |
| Universities / specialties | Admin CRUD + register catalog | ACTIVE |
| Institutions / orgs | Institution portal + training programs | ACTIVE |
| Users / roles | Admin users, activate, MFA reset | ACTIVE |
| Courses (academic LMS) | Super-admin courses + student | ACTIVE (super_admin gated) |
| Training programs (CPF/diploma) | Trainer/trainee large surface | ACTIVE |
| Enrollments / cohorts / sessions | Academic delivery | ACTIVE |
| Assessments / rubrics / submissions / grades | Academic | ACTIVE |
| Certificates | Issue + public verify | ACTIVE |
| Field Training core | Opportunities, applications, hours | ACTIVE |
| FT attendance / QR | Windows, mark present, live QR | ACTIVE |
| FT tasks / submissions | Student + admin | ACTIVE |
| FT PRE/POST assessments | PRE diagnostic; POST scored | ACTIVE |
| FT recorded lectures | YouTube import, heartbeat | ACTIVE |
| FT evaluation / Excel / Mutah | Templates, bulk ratings | ACTIVE |
| FT completion letters | PDF + zip | ACTIVE |
| FT reports | University/student/global/comprehensive | ACTIVE |
| FT scoring 20/20/40/20 | `fieldTraining.policy.service` + `qualification.js` | ACTIVE (canonical) |
| Legacy weighted eval 20/20/20/40 | `fieldTrainingEvaluation.scoring.js` | LEGACY_ACTIVE |
| Tafila approved overlay | dedicated services | LEGACY_ACTIVE (compatibility) |
| Analytics command center | Recharts + SSE | ACTIVE |
| Notifications inbox | + 60s bell poll | ACTIVE |
| Notification rules engine | Admin process-jobs | ACTIVE |
| Announcements / popups | CMS hosts on every dashboard | ACTIVE |
| Onboarding / user guides / tours | help module | ACTIVE |
| Audit logs | Admin | ACTIVE |
| Files / R2 | presign + ACL | ACTIVE |
| AI | Gemini, rate-limited | ACTIVE |
| Account deletion | web + mobile | ACTIVE |
| Mobile push | API present; Flutter compile-gated off | PARTIALLY_IMPLEMENTED |
| QA / risk / integrity cases | Mobile endpoints; **unmounted web CRUD** (CLN-001) | PARTIALLY_IMPLEMENTED |
| Reviewer / academic FT | Reports + enrollments | ACTIVE |
| External supervisor portal | 6 APIs + page | ACTIVE |
| Content hub | help, popups, announcements, tours, notifications | ACTIVE |
| Settings / security sessions | ACTIVE | ACTIVE |

**Broken implementations confirmed:** none (no isolated runtime failures reproduced).

**Abandoned:** unused lazy `HomePage` export; page index barrels. Not product modules.

Frontend feature folders: 39 under `frontend/src/features`. Backend modules: 43 under `backend/src/modules`.
