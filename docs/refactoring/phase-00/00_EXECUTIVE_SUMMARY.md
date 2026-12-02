# Phase 0 — Executive summary

**Status:** PARTIAL (architecture, inventory, and production-like frontend build measured; isolated React Profiler, visual baselines, backend process metrics, and authenticated request traces were not executed because they cannot be proven free of `backend/.env` / production Neon / production APIs).

**Date:** 2026-11-29  
**Repository:** `d:\LMS` · branch `main` · HEAD `30e78ee`

## What this phase is

A read-only architecture recovery audit of the existing React + Vite + Express stack. Next.js rewrite is **not** justified by the evidence collected.

## Headline measurements (current, not historical)

| Item | Current | Historical (brief / Phase 2A) |
|------|---------|--------------------------------|
| Entry JS | **555 KB** raw / **179 KB** gzip | ~624 / 175 |
| Initial JS graph (HTML modulepreload) | **878 KB** raw / **274 KB** gzip | not previously summed |
| Global CSS | **433 KB** raw / **68 KB** gzip | ~423 / 66 |
| Home extra CSS | 70 KB / 12 gzip | — |
| Field Training SCSS source | **199 KB** | ~195 KB |
| Largest lazy route | Admin FT Manage **305 KB** / 80 gzip | ~300 KB |
| Recharts (lazy) | **408 KB** / 118 gzip | ~398 KB |
| SCSS/CSS files | **54** | ~54 |

## Primary confirmed bottlenecks (non-database)

1. **Global CSS compiled into every authenticated and public route** (`app.scss` pulls Field Training, analytics, assessment builder, etc.). Evidence: `index.html` always links `index-TCmiFLv8.css` (433 KB).
2. **Initial JS graph still large** because Vite `manualChunks` + `modulepreload` download lucide, i18n, query, and router with the 555 KB entry.
3. **Framer Motion on marketing/auth** (128 KB lazy) and **Recharts** (408 KB lazy) are correctly split; they are not initial, but they dominate specific routes.
4. **Dashboard request fan-out is structural** (static): `BaseDashboardLayout` mounts `ContentCmsHosts` (popups + announcements) + `FieldTrainingTourHost` + `NotificationBell` (60s poll) on every portal shell. Student FT adds attendance-window polling. **Count not measured in a mock browser.**
5. **Backend ExcelJS is eager** on modules loaded with the FT/users/analytics route graph at process start. Puppeteer and Firebase Admin are **lazy**. Startup RSS was **not measured** (would load dotenv/`DATABASE_URL`).

## Dead code

Previous cleanup already removed `role.middleware.js` and `endpoints.auth.refresh`. Remaining high-confidence items are unused page **barrels**, an unused `HomePage` lazy export, and duplicate `useCountUp`. **No SAFE_DELETE of large feature modules.** Estimated safe cleanup size: **&lt;50 KB source**, negligible runtime.

## Recommendation

**KEEP_AND_INCREMENTALLY_MODERNIZE** the current React/Vite/Express stack.

Phase 1 should be hygiene only (unused barrels/exports, gitignore/watchers). Runtime wins start in Phases 3–6 (route-scoped CSS, lucide import discipline, dashboard query hosts, lazy ExcelJS).

## Safety

Application source was not modified. No files deleted. No DB access. No SSH. No production APIs. No git writes. Frontend `dist/` was generated locally for measurement (gitignored).
