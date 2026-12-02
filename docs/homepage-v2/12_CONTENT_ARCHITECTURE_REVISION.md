# 12 — Homepage Content Architecture Revision (Dec 2026)

**Purpose:** Lock the revised public IA and calculation rules after the owner’s Homepage 2.0 content priority update. Continues docs `01`–`11`; does not restart the project.

## 1. Required homepage order

1. Premium Hero  
2. EPROJECTO Impact Statistics  
3. Active Universities (`الجامعات المفعّلة على المنصة`)  
4. Confirmed Academic Partners  
5. Agreements & Memoranda of Understanding  
6. Events & Academic Activities  
7. Training Pathways (includes concise Field Training)  
8. BTEC IT and BTEC Business  
9. Micro-Credentials  
10. Latest News  
11. Training Achievements and Student Projects  
12. Photo Gallery  
13. Academic Partnership CTA  
14. FAQ and Footer  

Verbose theoretical bands (entry portals detail, long platform capability catalogues, duplicate journey/ecosystem storytelling) are **removed from the default homepage stack** or folded into pathways/achievements. They remain available in code for optional CMS re-enable.

## 2. Three university concepts (never conflate)

| Concept | Source of truth | Public claim |
|---------|-----------------|--------------|
| **Active universities** | LMS `universities` with `status=active` **and** verified platform participation (published/in-progress FT opportunity **or** ≥1 approved FT application from a student whose `primary_university_id` matches) | “Active on the platform” |
| **Confirmed academic partners (FT-CONF)** | `academicPartners.register.js` FT-CONF tier | Field-training cooperation partners |
| **Registration directory** | Internship journey static catalog / all `universities` rows | Not used as partner or activation marketing counts |

## 3. Impact statistics methodology

API: `GET /api/v1/public/landing-stats` (60s cache; visits still incremented).

| Field | Definition | Exclude |
|-------|------------|---------|
| `totalTraineesCount` | Distinct `student_id` with ≥1 `field_training_applications` row where `status=approved`, user `status=active`, and user has role code `student` | Admins/instructors/reviewers-only accounts; users without student role; non-approved applications; registrations alone |
| `activeTraineesCount` | Subset of total where latest relevant approved app `training_status` ∈ active lifecycle (pre-assessment through eligible_for_completion, including `in_training`) and not `completed`/`failed`/`expelled` | Completed/failed/expelled |
| `completedTraineesCount` | Distinct students with approved app where `training_status=completed` **or** `completion_letter_issued_at IS NOT NULL` | Pending/approved-but-not-finished |
| `activeUniversitiesCount` | Count of universities matching Active Universities criterion (§2) | Inactive directory rows; partners without platform participation |
| `partnerUniversitiesCount` | FT-CONF count from verified register (also mirrored in frontend) | DB directory count |
| `signedAgreementsCount` | Published agreements in homepage agreements register / CMS published set | Confidential contracts not listed |
| `completedTrainingHoursCount` | `SUM(completed_training_hours)` over approved FT applications for student-role active users | Synthetic inflated hours without attendance backing (hours still as stored; no fabrication) |
| `completedProgramsCount` | Count of `field_training_opportunities` with `status=archived` **plus** `training_programs` marked completed/archived when present | Draft opportunities |
| `completionDocumentsCount` | Count of approved apps with `completion_letter_issued_at IS NOT NULL` | — |
| Legacy fields | Keep existing payload keys for compatibility | Do not relabel `usersCount` as trainees |

**Omit (do not invent):** BTEC trainee headcount, practical-project counts, corporate ORDERZHOUSE/GIGZHOUSE volume, 100k target as achieved.

## 4. Content persistence strategy (no production migration in this pass)

- **Verified static registers** (git): partners, agreements, events, news, gallery, achievements — under `frontend/src/features/homepage/`.
- **CMS overlay** via existing `system_settings` JSON key `homepage_cms_v1` (draft + published). No new Prisma tables until owner-approved schema in `13_HOMEPAGE_CMS_SCHEMA_PROPOSAL.md`.
- Public reads **published** overlay merged over registers; drafts never leave admin APIs.

## 5. Battechno research notes (Dec 2026 refresh)

Confirmed on https://battechno.com: TTU MoU (field training IT), TAG strategic MoU, workshops (Zaytoonah, Arab University College of Technology), recognitions for Isra, AAU, Aqaba UT, Mutah, Ajloun National, Certiport ATC (company-level). Owner confirmation remains authoritative for AAU + Isra as FT-CONF.
