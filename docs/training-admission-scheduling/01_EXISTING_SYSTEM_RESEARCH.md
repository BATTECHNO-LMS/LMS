# 01 — Existing System Research

**Date:** 2026-12-03  
**Scope:** Training Admission & Scheduling — reuse map (no disconnected second LMS).

## Reusable surfaces

| Concern | Reuse | Path |
|---------|-------|------|
| Public university/faculty/major/hours UX | Internship journey taxonomy + hours 80–300 | `frontend/src/features/internshipJourney/*` |
| Public institutions (schools) | `GET /organizations/public/institutions` | `organizations.service.js` |
| Field Training enrollment after acceptance | Existing FT application/enrollment services | `fieldTraining.applications.service.js`, workflow |
| Institution training after acceptance | `training_programs` / cohorts / enrollments | `trainingPrograms/*` |
| Notifications | `notification.service` + notification engine | `shared/services/notification.service.js` |
| OTP / verified contact | Email OTP utilities | `auth/emailVerification.service.js` |
| Admin nav pattern | `ADMIN_NAV_GROUPS` | `frontend/src/constants/adminNavigation.js` |
| Completions / impact | Existing FT letters + Training Impact Record | `trainingAchievements` / completion letters |
| Design system | Landing + admin components | navy / ivory / gold |

## Gaps (require additive models)

- Admission campaigns  
- Public training applications (pre-enrollment queue)  
- Applicant availability grids  
- Training pathways catalog (BTEC/university configurable)  
- Training rooms + capacities  
- Trainer availability slots  
- Training groups + seat reservations  
- Waiting list  
- Schedule proposals / confirmations  
- Reschedule requests  

## Explicit non-goals

- Do not rewrite Field Training scoring (20/20/40/20).  
- Do not create fake university tenants from public apps.  
- Do not treat BTEC schools as universities.  
- Do not auto-enroll on submit.  
- Do not apply production migrations in this pass (proposal SQL only until owner approval).
