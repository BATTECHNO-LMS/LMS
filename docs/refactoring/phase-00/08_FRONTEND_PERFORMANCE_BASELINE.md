# 08 — Frontend performance baseline

## Method

- Isolated `cd frontend && npm run build` (Vite production). No backend, no Neon, no production HTTP.
- Sizes from Vite gzip reporter + `dist/index.html` modulepreload list.
- React Profiler, LCP, INP, CLS, DOM size, click-to-content: **NOT_MEASURED** (would need a mocked SPA or production — both forbidden without isolation fixtures).
- Dashboard request count: **static architecture only**.

## Initial transfer (cold HTML)

JS modulepreload sum: **877.97 KB raw / 274.37 KB gzip**  
CSS: **432.94 KB raw / 67.62 KB gzip**  
Google Fonts CSS is additional network (IBM Plex Sans Arabic + Tajawal, 4 weights each) — not in Vite dist.

Largest initial dependency: **entry `index-*.js` 555 / 179**, then **react-vendor 142 / 46**.

## Route chunks (lazy)

| Route-ish chunk | Raw | Gzip |
|-----------------|-----|------|
| AdminFieldTrainingManagePage | 305.5 | 80.1 |
| StudentFieldTrainingDetailPage | 85.6 | 20.3 |
| Home | 44.7 | 11.7 |
| InternshipJourneyPage | 58.2 | 19.9 |
| StudentDashboardPage | 28.6 | 7.0 |
| recharts | 407.7 | 117.9 |
| framer-motion | 128.0 | 42.0 |

Home also downloads **70 KB / 12 gzip** extra CSS.

## Query / request orchestration (static)

On **every** dashboard layout:

1. `ContentCmsHosts` → popups/active + announcements/active  
2. `NotificationBell` → unread-count, **refetchInterval 60s**  
3. `FieldTrainingTourHost` → onboarding/active (help)

Student FT additionally:

- `dashboard-summary`
- `onboarding/field-training`
- `useActiveAttendanceWindows` polling when windows exist

Admin FT manage: 7–60s intervals (QR 7s, command center 60s, student hooks 30s, admin default 20s).

Analytics: SSE preferred; 30s poll fallback.

**Axios GET** retries once on 502–504 — can amplify outages (observed historically during SIGSEGV). Mutations not retried.

## Rendering suspicions (unmeasured)

- Oversized manage page (single 305 KB chunk + 199 KB global FT CSS)
- `AuthProvider` wraps public routes
- Lucide imported widely → 63 KB dedicated chunk in **initial** graph
- No `transition: all` found; several `backdrop-filter` blurs in SCSS

## Cold vs warm navigation

NOT_MEASURED. Do not compare to production TTFB/Neon.
