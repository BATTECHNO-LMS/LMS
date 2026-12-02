# EPROJECTO LOCAL PERFORMANCE PHASE 2B REPORT

Status: **PASS** (material payload reduction; React runtime not fully profiled)  
Database accessed: **NO**  
Production modified: **NO**  
Git commit/push: **NO**

| Item | Value |
| --- | --- |
| Branch | `main` |
| HEAD | `ab454bb6d074344dbaf1778816a3e6ab74c4b1de` |
| Prior optimized reference | `328ee2ec3d8ac98e9d38e422cc9365d978be41f6` (Phase 2A report HEAD) |

---

## 1. Executive Summary

Phase 2B identified and fixed the **real** initial-shell bottlenecks:

1. **Eager i18n dictionaries** (especially Arabic/English Field Training JSON) dominated the entry JS chunk (~504 KB rendered from `src/i18n` alone).
2. **Global `app.scss`** pulled Field Training (~195 KB source) plus admin/student/analytics/MFA/task-submission styles into every route (~433 KB CSS).
3. **Home `features-dashboard.svg`** (~248 KB) was a 500×500 path-heavy decoration rendered at ~12rem.

After high-confidence changes (route CSS extraction, deferred i18n namespaces, WebP home deco, Tajawal-only Google Fonts, lazy session/MFA providers):

| Metric | Before 2B | After 2B | Delta |
| --- | ---: | ---: | ---: |
| Entry JS raw | 638,961 | 298,556 | **−53%** |
| Entry JS gzip9 | 178,922 | 85,574 | **−52%** |
| Entry CSS raw | 432,941 | 82,999 | **−81%** |
| Entry CSS gzip9 | 66,843 | 15,429 | **−77%** |
| Home illustration | 253,617 (SVG) | 25,744 (WebP) | **−90%** |
| Initial HTML preload gzip9 (JS+CSS linked) | ~334 KB | ~196 KB | **−41%** |

Database was never started or queried.

---

## 2. Historical Regression Analysis

Phase 2A baseline (report): Entry JS **160,398 gzip** / CSS **61,706 gzip**.  
Pre-2B local build: Entry JS **~175–179 KB gzip** / CSS **~66–67 KB gzip**.

### Why entry JS grew (~160 → ~175 KB gzip)

Concrete contributors still present in the pre-2B entry module graph (rollup visualizer):

| Added/Changed Module | Entered Initial JS? | Approx Cost (rendered) | Notes |
| --- | --- | ---: | --- |
| `locales/ar/fieldTraining.json` | YES | ~95 KB | Required FT feature growth; accidentally global |
| `locales/en/fieldTraining.json` | YES | ~72 KB | Same |
| `locales/*/fieldTrainingEvaluation.json` | YES | ~34 KB | Same |
| `locales/*/fieldTrainingReports.json` | YES | ~26 KB | Same |
| `locales/*/analytics.json` + courses + userGuide | YES | tens of KB | Route-specific, eagerly bundled |
| `app/router/index.jsx` + `lazyPages.js` | YES | ~87 KB | Route map growth (factories only; pages stay lazy) |
| `axios` helpers in entry | YES | ~162 KB grouped | Shared API client (required) |
| Auth session/MFA static imports | YES | small + lucide pull | Accidental eager via `AuthContext` |

**Verdict:** Growth is mostly **required feature dictionary growth** shipped through an **accidental eager i18n architecture**, not a mysterious Vite regression. Build config remained comparable (manualChunks already present).

### Why entry CSS grew (~61.7 → ~66 KB gzip)

Diff `328ee2e..HEAD` on `app.scss` added global `@use` of:

- `activity-audit` (~15 KB source)
- `mfa-security` (~13 KB)
- `motifs` (~1.5 KB)
- `task-submission` (~23 KB)

Plus large growth in `_field-training.scss` (+~885 lines in that range).

**Verdict:** **Accidental initial CSS growth** from registering new feature styles globally.

### Comparable?

Yes, directionally comparable (same Vite app, same manualChunks strategy). Absolute gzip differences also reflect new FT/admin product surface since 2A — but the delivery mechanism (global SCSS + eager JSON) made that surface cost hit **every** first paint.

---

## 3. Current Initial Import Graph (after)

```
main.jsx
  → i18n (boot namespaces only)
  → App.jsx
      → AppProviders (QueryClient, Locale, Router, Auth, Tenant)
      → AppRouter
          → eager: AuthLayout, PortalPickerPage, RootRedirect, guards
          → lazyPages factories (page bodies still dynamic import)
  → app.scss (foundation + auth/dashboard/notifications shell only)
```

Classification highlights:

| Module | Class |
| --- | --- |
| React/query/router/auth chrome | REQUIRED_INITIAL |
| Portal picker + lucide icons | REQUIRED_INITIAL (public) |
| Boot i18n (common/auth/nav/landing/…) | REQUIRED_INITIAL |
| FT/analytics/courses/userGuide i18n | ROUTE_SPECIFIC (deferred) |
| Field Training / admin / student SCSS | ROUTE_SPECIFIC |
| framer-motion | ROUTE_SPECIFIC (Home/auth motion) |
| recharts / Admin manage | ROUTE_SPECIFIC (lazy) |

---

## 4. Entry Bundle Contributors (pre-fix evidence)

Visualizer group totals inside `index-*.js` **before** i18n deferral:

| Group | Approx rendered |
| --- | ---: |
| `src/i18n` | 504,516 |
| `nm:axios` | 161,614 |
| `src/app` | 87,658 |
| `src/features` | 62,615 |
| `src/utils` | 35,188 |

Top files: `ar/fieldTraining.json`, `en/fieldTraining.json`, `router/index.jsx`, `lazyPages.js`, axios utils.

After deferral, Vite entry is **275.53 kB / 85.85 kB gzip**; FT locale JSON appears as separate `fieldTraining-*.js` chunks.

---

## 5–7. Global SCSS / Route Ownership / FT Split

### Kept global (`app.scss`)

reset/base/tokens, buttons/forms/cards/tables/modals/design-system, brand/portal/spinner/sidebar/filters/badges/actions/permission-gate, dashboard layouts, auth, dashboard, notifications.

### Moved to route stylesheets

| Route sheet | Contents | Loaded with |
| --- | --- | --- |
| `field-training.route.scss` | `_field-training.scss` | FT lazy routes (+ student/instructor/reviewer shells) |
| `admin-shell.route.scss` | admin/crud + audit + task/training component SCSS | `AdminLayout` |
| `student-shell.route.scss` | student + FT + course/task SCSS | `StudentLayout` / `TraineeLayout` |
| `instructor-shell.route.scss` | instructor + FT + training SCSS | `InstructorLayout` / `TrainerLayout` |
| `reviewer-shell.route.scss` | reviewer + FT | `ReviewerLayout` |
| `analytics.route.scss` | analytics page + chart cards | analytics lazy routes |
| `assessment-builder.route.scss` | assessment builder | assessment create/edit |
| `user-guide.route.scss` | help | user-guide/help routes |
| `mfa-security.route.scss` | MFA UI | login/security + authenticated shells |
| `motifs.route.scss` | dashboard motifs | authenticated shells |

**Field Training CSS initially global:** YES → **After:** ROUTE-SPLIT (not in entry CSS).

---

## 8. Home Asset Optimization

| Step | Result |
| --- | --- |
| SVGO multipass on SVG | 253,617 → 210,945 (−17%) |
| Raster WebP @ 400×400 (2× of ~12rem deco) | **25,744 bytes** |
| Runtime import | WebP |
| `width`/`height` on deco `<img>` | set for features item |
| Original SVG | retained on disk (not imported) |

Visual role: low-opacity section decoration — WebP acceptable; SVG source kept for regeneration.

---

## 9. Fonts

| Font | Weights requested before | After | Used in SCSS? |
| --- | --- | --- | --- |
| Tajawal | 400–700 | **400–700** | Primary (`$font-family-base`) |
| IBM Plex Sans Arabic | 400–700 | **removed from Google CSS** | Fallback name only in stack |

Weight usage counts: 400 (6), 500 (9), 600 (149), 700 (199). **No unused weight removed** among 400–700. CSS also uses 800 frequently but Google never served 800 (synthetic bold) — left unchanged to avoid typography redesign.

Arabic typography regression: **not intended**; stack still lists IBM Plex as local/system fallback.

---

## 10–11. Icons / Framer Motion

- **lucide** still initial (~11 KB gzip) via portal picker — left alone (not worth hours).
- **react-icons** remains landing/route scoped.
- **framer-motion** remains non-entry; Home/auth motion chunks unchanged.
- Auth `SessionManager` / `StepUpProvider` now `React.lazy` so logged-out public shell does not parse those modules up front.

---

## 12–13. Providers / i18n

Providers audited: no charts/PDF/Excel in Auth/Tenant/Locale.

i18n change:

- Boot namespaces eager: common, auth, dashboard, navigation, validation, emptyStates, landing, legal, notifications.
- Heavy namespaces loaded via `import.meta.glob` + `ensureI18nNamespaces` from layouts / `lazyPages` extras.
- `partialBundledLanguages: true`.

---

## 14. Before/After Bundle Metrics

| Metric | Before | After | Delta |
| --- | ---: | ---: | ---: |
| Entry JS raw | 638,961 | 298,556 | −340,405 |
| Entry JS gzip9 | 178,922 | 85,574 | −93,348 |
| Entry CSS raw | 432,941 | 82,999 | −349,942 |
| Entry CSS gzip9 | 66,843 | 15,429 | −51,414 |
| Initial preload gzip9 | ~334 KB | ~196 KB | ~−138 KB |
| Home JS (chunk) | ~44.7 / 11.7 KB | ~44.7 / 11.7 KB | ~0 |
| Home CSS (landing) | ~70.1 / 12.3 KB | ~70.1 / 12.3 KB | ~0 (already split) |
| Home illustration | 253,617 | 25,744 | −227,873 |
| Dist assets total | ~4.15 MB (prior) | similar order; entry smaller | entry-focused win |
| Build time | ~17.9 s | ~16.9 s | minor |

### CSS chunk table (after)

| Route/Chunk | CSS Raw | Gzip9 | Initial? |
| --- | ---: | ---: | --- |
| `index-*.css` | 82,999 | 15,429 | YES |
| `Home-*.css` | 70,138 | 12,252 | Home only |
| `field-training-*.css` | 161,153 | 24,309 | NO |
| `student-shell-*.css` | 234,094 | 34,486 | Student shell |
| `AdminLayout-*.css` | ~98 KB | — | Admin shell |
| `analytics-*.css` | 19,260 | 4,371 | NO |
| `mfa-security-*.css` | ~12 KB | — | Login/shell |
| `assessment-builder-*.css` | ~19 KB | — | NO |

### JS chunk table (selected)

| Chunk | Raw (Vite) | Gzip | Initial? | Reason |
| --- | ---: | ---: | --- | --- |
| `index-*.js` | 275.53 KB | 85.85 KB | YES | App shell |
| `react-vendor` | 142.23 | 45.58 | preload | React |
| `lucide` | 62.62 | 11.14 | preload | Portal icons |
| `i18n` runtime | 49.49 | 16.26 | preload | i18next |
| `fieldTraining-*.js` (locales) | ~61–64 | ~19–23 | NO | Deferred FT dictionaries |
| `Home-*.js` | 44.72 | 11.73 | NO | Lazy home |
| `framer-motion` | 127.97 | 42.04 | NO | Motion routes |
| `AdminFieldTrainingManagePage` | 305.56 | 80.13 | NO | Lazy admin |
| `recharts` | 407.72 | 117.94 | NO | Analytics |

---

## 15. Browser Performance

Not fully re-traced in a headed browser this phase (no DB / no prod API). Payload evidence is from production `vite build` artifacts. React Profiler on dashboards: **NOT_FULLY_TESTED**.

---

## 16. Visual / RTL Regression

- No UI redesign; SCSS moved, not rewritten.
- RTL tokens/layouts remain in global foundation.
- Critical smoke: production build **PASS**.
- Unit suite: **234 pass / 2 fail** — failures are pre-existing source-string UI tests (`field training status badge`, `evaluation template tab file input`), unrelated to CSS/i18n deferral.
- Manual multi-breakpoint screenshot matrix not automated here; recommend quick visual check of `/`, `/portals`, `/login/student`, admin/student shells, one FT page.

---

## 17. Remaining Bottlenecks

1. **lucide still preloaded** on public portal (~11 KB gzip).
2. **Student/instructor shells still download full FT CSS** (attendance popup + FT ownership) — admin dashboard does **not**.
3. **AdminFieldTrainingManagePage ~80 KB gzip** + **recharts ~118 KB gzip** — Phase 2C candidates.
4. **axios + router map** still large in entry (required).
5. **Landing Home CSS ~70 KB** (Tailwind landing) — separate from global app CSS.
6. React render/DOM still unprofiled with fixtures.

---

## 18. Recommended Phase 2C

1. Split `_field-training.scss` into student vs admin manage partials so student shell drops manage composer CSS.
2. Profile Admin Manage page module graph; defer PDF/Excel/ZIP inside tabs.
3. Consider replacing portal lucide icons with tiny inline SVGs to drop lucide preload.
4. Fixture-based React Profiler for student/admin dashboards.
5. Optional: load only active language’s deferred JSON (already loads both ar+en on ensure — can halve FT locale network).

---

## Classification

| Issue | Status |
| --- | --- |
| Initial bundle | **RESOLVED** (materially under target) |
| Global CSS | **RESOLVED** (materially under target) |
| Home asset | **RESOLVED** (<100 KB) |
| React runtime | **NOT_FULLY_TESTED** |
| Dev repo clutter | **IMPROVED** (gitignore + Vite watch ignores for tmp/uploads/qa) |

Suggested commit message (not created):

`perf: split global styles and reduce initial frontend payload`
