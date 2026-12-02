# 03 — Public Statistics Definitions (Homepage 2.0)

**Purpose:** Define every number shown on the EPROJECTO public landing page so engineering, content, and leadership agree on **what is counted**, **what must not be shown**, and **what requires new implementation**.

**API / code anchor (current production behavior):**

- Backend: `backend/src/modules/public/landingStats.service.js`
- Repository: `backend/src/modules/public/landingStats.repository.js`
- Frontend consumption: `frontend/src/features/landing/landingStats.service.js`, `LandingStatsContext`, `LandingStats.jsx`
- Hero strip displays subset: `usersCount`, `visitsCount`, `cohortsCount`, `certificatesCount` (maps to `certificatesCount` / issued certificates in payload)

---

## 1. Golden rules for Homepage 2.0

1. **EPROJECTO stats ≠ BAT TECHNO company-wide stats** — Do not surface ORDERZHOUSE orders, freelancer marketplace totals, or corporate 100k **target** as if they were LMS trainee achievements.
2. **`usersCount` ≠ trainees** — Includes all active users in the platform directory (admins, instructors, reviewers, students, etc.).
3. **`universitiesCount` ≠ partner universities** — Counts **active records in the universities directory**, not FT-CONF agreements (see doc `02`).
4. **100,000 initiative** — Narrative-only via battechno link; **never** bind to a landing API field without explicit product decision.
5. New metrics marked **“to implement carefully”** must not ship with placeholder hard-coded marketing numbers.

---

## 2. Currently available metrics (landing API)

These fields are computed today (60s cache TTL on the endpoint; visits incremented per request).

| Field | Display intent (homepage) | Definition (technical) | Caveats for copy |
|-------|---------------------------|------------------------|------------------|
| `usersCount` | “Active users” / platform participation | `users.count({ status: 'active' })` | **Not** trainee-only; **not** “100k qualified” |
| `visitsCount` | Landing engagement | Monotonic counter in `system_settings` key `landing_page_visits`, +1 per stats API hit | Includes bots/crawlers; not unique visitors |
| `universitiesCount` | Institutions on platform | `universities.count({ status: 'active' })` | Directory tenants, not signed MoU count |
| `microCredentialsCount` | Micro-credential programs defined | `micro_credentials.count()` (all rows) | Includes draft/inactive unless filtered later |
| `cohortsCount` | Academic cohorts | `cohorts.count()` | All cohorts, not only FT |
| `assessmentsCount` | Assessments in system | `assessments.count()` | Not shown in hero strip today |
| `certificatesCount` | Certificates issued | `certificates.count({ status: 'issued' })` | Platform-issued records in `certificates` table |
| `issuedCertificatesCount` | Alias in payload | Same as `certificatesCount` in current service | Duplicate key for UI flexibility |
| `attendanceRate` | Attendance quality | `present` + `late` attendance records ÷ all attendance records × 100 (rounded) | Cohort/session scoped data globally aggregated |
| `sessionsThisWeekCount` | Activity pulse | Sessions with `session_date` in current calendar week (server local Mon–Sun) | Timezone = server |
| `openAssessmentsCount` | Open for students | Assessments with status `open` or `published` | — |
| `activePrograms` | Phone/dashboard decorative bars | Derived: training bar uses `attendanceRate`; micro-credential bar uses `min(100, round(certificatesCount/microCredentialsCount*100))` | **Not** independent KPIs; do not quote as percentages in press |

**Repository note:** `getQaCompletionRate()` exists in the repository but is **not** exposed in the landing payload today.

---

## 3. Hero strip vs full payload

`LandingStats.jsx` hero configuration:

| UI label key | Value key |
|--------------|-----------|
| `hero.liveStats.users` | `usersCount` |
| `hero.liveStats.visits` | `visitsCount` |
| `hero.liveStats.cohorts` | `cohortsCount` |
| `hero.liveStats.certificates` | `certificatesCount` |

Homepage 2.0 may add cards (e.g. micro-credentials, attendance) only if definitions in §2 are mirrored in i18n tooltips.

---

## 4. New desired metrics (not in landing API yet)

| Metric | Proposed meaning | Status | Implementation notes |
|--------|------------------|--------|----------------------|
| `partnerUniversitiesCount` | Count of **FT-CONF** institutions from doc `02` register | **To implement carefully** | Should be **config-driven** or admin-maintained, not `prisma.universities.count` |
| `distinctTraineesCount` | Unique students with field training enrollment or **approved** FT applications | **To implement carefully** | Exclude admins, instructors, test accounts; define enrollment + application status enums with analytics |
| `trainingHoursCount` | Sum of attended session durations (or approved FT log hours) | **To implement carefully** | Requires consistent session length + attendance rules; beware double-counting |
| `microCredentialsIssuedCount` | Credentials **earned** by learners (enrollment completion), not MC definitions | **To implement carefully** | Distinct from `microCredentialsCount` and `certificatesCount` unless unified |
| `verifiedBadgesPublicCount` | Publicly verifiable digital badges | **Not productized** | Platform has `micro_credentials` entity; public badge verification story is partial — see doc `04` |

**Label in UI:** For any “to implement carefully” metric, show “—” or hide until backend ships; **never** use BAT TECHNO corporate numbers as fallback.

---

## 5. Anti-patterns (explicit warnings)

| Wrong claim | Why it is wrong | Use instead |
|-------------|-----------------|-------------|
| “100,000 trainees on EPROJECTO” | 100k is a **national target** on battechno | Link to 100k initiative; use `distinctTraineesCount` when implemented |
| “X partner universities” from DB | DB = onboarded directories | `partnerUniversitiesCount` from register (currently **4** FT-CONF) or tiered copy |
| “Users” = “Trainees” | RBAC mix | Separate labels or future `distinctTraineesCount` |
| Freelancer / order volume from ORDERZHOUSE | Different product | Omit from EPROJECTO landing |
| Certiport exams passed = EPROJECTO certificates | Different issuers | Certiport → BAT TECHNO ATC; platform certs → `certificatesCount` |

---

## 6. Suggested public-facing labels (bilingual hints)

| Field | EN (honest) | AR (honest) |
|-------|-------------|-------------|
| `usersCount` | Active platform accounts | حسابات نشطة على المنصة |
| `visitsCount` | Homepage visits | زيارات الصفحة الرئيسية |
| `universitiesCount` | Universities on the platform | جامعات مفعّلة على المنصة |
| `cohortsCount` | Learning cohorts | أفواج أكاديمية |
| `certificatesCount` | Certificates issued on EPROJECTO | شهادات صادرة عبر إي بروجيكتو |
| `microCredentialsCount` | Micro-credential programs | برامج الشهادات المصغّرة |
| `attendanceRate` | Session attendance rate | نسبة حضور الجلسات |

Tooltips should mention aggregation scope (platform-wide).

---

## 7. Engineering checklist (when implementing new metrics)

- [ ] Add definition row to this document before merge  
- [ ] Add unit/integration test for exclusion rules (test users, staff roles)  
- [ ] Update `emptyPayload()` defaults in `landingStats.service.js`  
- [ ] Extend i18n `landing.hero.liveStats.*` with tooltip keys  
- [ ] Content review against doc `01` (no corporate stat leakage)  

---

## 8. Related documents

- Partnership count source: `02_ACADEMIC_PARTNERSHIP_REGISTER.md`  
- Qualifications vs certificates: `04_BTEC_AND_MICROCREDENTIAL_CONTENT.md`  
- Where stats appear in layout: `05_HOMEPAGE_ARCHITECTURE.md`