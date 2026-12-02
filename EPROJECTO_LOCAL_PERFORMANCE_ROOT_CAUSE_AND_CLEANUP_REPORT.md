# EPROJECTO LOCAL PERFORMANCE ROOT CAUSE AND CLEANUP REPORT

Date: 2026-11-17  
Branch: `main` @ `ab454bb` (pre-cleanup HEAD; cleanup uncommitted)  
Database investigated: **NO**  
Production modified: **NO**  
Git commit/push: **NOT performed** (per restrictions)

---

## 1. Executive Summary

Local Vite is **not** the primary bottleneck (cold ready ~1.3s). The heavy feel comes from:

1. **Large initial browser payload** (~1.36 MB raw / ~334 KB gzip JS+CSS shell, including lucide preload).
2. **Monolithic global CSS** (~423 KB / ~66 KB gzip) compiled from ~54 SCSS/CSS files (~634 KB source).
3. **Home runtime assets**: `framer-motion` (~41 KB gzip) + `features-dashboard.svg` (**248 KB**).
4. **Heavy lazy admin chunks** (Manage page ~300 KB, recharts ~398 KB) — fine when lazy, painful on those routes.
5. **Repo/local disk clutter** (`backend/tmp` ~70 MB, `backend/uploads` ~100 MB) — hurts IDE/search/clone, not the browser.

Safe cleanup removed **20 unused files (~2.3 MB)** and the unused frontend `xlsx` dependency. Initial JS/CSS sizes were **unchanged** (those files were not on the critical path). Dist total dropped ~1.2 MB because hashed copies of deleted assets left the build.

---

## 2. Primary Root Cause

```text
PRIMARY_ROOT_CAUSE = MIXED
  dominant runtime: INITIAL_BUNDLE (+ CSS_RUNTIME + ASSETS on Home)
  dominant “dev machine feel”: DEV_TOOLING / repo artifacts + heavy route chunks when opened
```

Evidence:

- Vite `ready in 1341 ms` (after cleanup 456 ms reported; warm FS).
- `index.html` preloads entry + react-vendor + i18n + tanstack + react-router + **lucide** + global CSS.
- Entry JS alone ~624 KB / ~175 KB gzip.
- Global CSS ~423 KB / ~66 KB gzip.
- Home additionally pulls framer-motion + 248 KB SVG.

---

## 3. Local Startup Analysis

| Metric | Value |
|---|---|
| Frontend Vite cold ready | **1341 ms** (before); **456–1292 ms** after (warm) |
| First HTML 200 | **354 ms** after ready |
| Backend listen | Not measured cleanly — process exits without local `MFA_ENCRYPTION_KEY` |
| Package manager | **npm** (no workspace/turbo/nx root) |
| Structure | `frontend/`, `backend/`, `mobile/`, `qa/`, many root reports |

---

## 4. HMR Analysis

| Change | Result |
|---|---|
| SCSS (`app.scss`) | **~272 ms** to HMR signal |
| React (`LanguageSwitcher.jsx`) | Timeout in log capture (~15s) — inconclusive (stdout/stderr split); not proven slow |

SCSS is **not** dramatically slower than JSX in the successful SCSS measurement.

---

## 5. Production Build Analysis

| Metric | Before cleanup | After cleanup |
|---|---:|---:|
| Build time | 27.4 s / 31.0 s wall | **15.5 s** / 16.9 s wall |
| Dist total | 5944 KB | **4770 KB** |
| JS total | 3538 KB (345 chunks) | 3538 KB |
| CSS total | 519 KB (3 chunks) | 519 KB |
| Other assets | 633 KB | 633 KB (still includes 248 KB features SVG) |
| Initial JS+CSS gzip | **~334 KB** | **~334 KB** (unchanged) |

Largest chunks:

| Chunk | Raw | Gzip | Initial? |
|---|---:|---:|---|
| `index-*.js` (entry) | 624 KB | 175 KB | YES |
| `index-*.css` | 423 KB | 66 KB | YES |
| `recharts` | 398 KB | 115 KB | NO (analytics) |
| `AdminFieldTrainingManagePage` | 300 KB | 78 KB | NO |
| `features-dashboard.svg` | 248 KB | 72 KB | with Home |
| `react-vendor` | 139 KB | 45 KB | YES |
| `framer-motion` | 125 KB | 41 KB | with Home/auth |

---

## 6. Repository Large Files

Top non-`node_modules` files are mostly **GENERATED / DEVELOPMENT_ONLY**:

- `backend/tmp/*.zip` ~27 MB ×2
- `backend/uploads/**` PDFs/letters
- `.deploy-tools/lms-deploy.tar.gz` ~3.5 MB
- Root Tafila dry-run JSON/CSV

These do **not** ship to the browser.

---

## 7. Runtime-Shipped Files

Classified impactful shipped assets:

- Partner **webp** under `src/assets/partners` — KEEP
- Landing illustrations under `src/assets/landing/illustrations` — KEEP / OPTIMIZE features-dashboard
- Brand `eprojecto-logo.webp` — KEEP
- `public/eprojecto-logo.png` (OG) — KEEP

---

## 8. Dead Source Files

- `frontend/src/features/analytics/analyticsExport.js` — **deleted** (zero importers; pulled unused `xlsx`)

---

## 9. Duplicate / Legacy Files

- Duplicate Storyset SVGs in `src/assets/images/` vs landing copies — **deleted** unused originals
- Legacy `public/partners/*.png` superseded by src webp — **deleted**
- Dual icon libraries (`lucide-react` + `react-icons`) — KEEP for now (both used); consolidation = next phase

---

## 10. Public Assets

Audited `frontend/public/`.

Kept: favicon, apple-touch-icon, eprojecto-logo.png, eprojecto-icon-192.png.  
Removed: unused partner PNG set (~1.2 MB).

---

## 11. JS Bundle Analysis

Routes are extensively `React.lazy` via `lazyPages.js` — good.

Remaining issues:

- Entry still large (shared shell + auth/tenant providers + common components).
- **lucide** preloaded globally (navbar/empty states).
- Heavy libs mostly chunked: recharts, framer-motion.

---

## 12. Route Splitting

Admin, Field Training, Analytics, Reports, Student FT detail — **lazy**.  
Eager: providers, router shell, `PortalPickerPage`, `AuthLayout`, protected wrappers.

---

## 13. React Rendering

Not fully instrumented with React Profiler in-browser this pass.

Observed structural risks (code review):

- StrictMode double-mount in `main.jsx`
- Dashboard hosts: announcements + popups + notifications + onboarding + summary (request fan-out; already mitigated retries earlier)
- Very large page components (ManageEvaluationTemplateTab ~1294 lines, AdminFieldTrainingPage ~1181)

---

## 14. DOM Analysis

Not measured with live browser CDP this pass (no automated DOM counts). Flagged large list UIs for next phase virtualization review.

---

## 15. SCSS/CSS Analysis

| Metric | Value |
|---|---|
| SCSS/CSS files | 54 |
| Source total | ~634 KB |
| Largest | `_field-training.scss` 195 KB |
| Generated CSS | 423 KB / 66 KB gzip (global) + Home 69 KB / 12 KB gzip |
| Import model | Global `app.scss` → pulls page partials |

SCSS HMR measured fine (~272 ms). Problem is **runtime CSS weight**, not compile pain.

No SCSS→CSS migration performed.

---

## 16. Images

Deleted unused PNG/SVG duplicates (~2.1 MB).  
Remaining hotspot: `features-dashboard.svg` 248 KB on Home.

---

## 17. Fonts

Google Fonts from `index.html`:

- IBM Plex Sans Arabic: 400/500/600/700
- Tajawal: 400/500/600/700

Likely over-fetch vs actual weights used — OPTIMIZE next (not changed to avoid visual risk).

Backend Sakkal Majalla TTFs (~400 KB each) used for PDF — backend only.

---

## 18. Icons

- `lucide-react` in initial preload (~61 KB / 11 KB gzip)
- `react-icons/fi` on landing (small separate chunk ~9 KB)

---

## 19. Dependencies

Removed: frontend `xlsx` (unused).  
Duplicate functionality remaining: lucide + react-icons.  
Backend heavy libs (exceljs, puppeteer, jszip) are module-scoped; puppeteer lazy-required in PDF renderer.

---

## 20. Duplicate Requests

Already constrained in prior reliability work (`queryClient` max 1 retry on 5xx; no 403 retry).  
Dashboard still mounts multiple independent queries (expected bounded fan-out). Not re-HAR’d this pass.

---

## 21. Vite Tooling

Config is lean (`@vitejs/plugin-react` only). Watch ignores `dist/node_modules/.git/uploads`. Source maps off in prod build. No ESLint/tsc in Vite path.

---

## 22. Backend Non-DB Runtime

`app.js` loads full route tree at boot (can pull Excel modules transitively).  
Puppeteer is lazy.  
Local backend start blocked by MFA env in this workspace — not a DB finding.

---

## 23. Files Removed

20 files deleted (see manifest). ~2,303.5 KB.

---

## 24. Files Optimized

None converted this pass (SVG/font optimization deferred to preserve visuals).

---

## 25. Dependencies Removed

- `xlsx` from frontend `package.json` / lockfile
- Removed `xlsx` manualChunk rule

---

## 26. Before/After Metrics

| Metric | Before | After | Improvement |
|---|---:|---:|---:|
| Vite cold ready | 1341 ms | 456–1292 ms | ~same / warmer |
| React HMR | inconclusive | inconclusive | — |
| SCSS HMR | 272 ms | not remeasured | — |
| Build time | 27.4 s | 15.5 s | faster (also warmer cache) |
| Dist total | 5944 KB | 4770 KB | **-1174 KB** |
| Initial JS gzip | ~175 KB (entry) / ~334 KB all preloads | same | 0 (expected) |
| Initial CSS gzip | ~66 KB | same | 0 |
| Dashboard requests 30s | not remeasured | not remeasured | — |
| Route nav | not automated | smoke unit PASS | — |

---

## 27. Remaining Bottlenecks

1. Compress / replace `features-dashboard.svg` (248 KB).
2. Split global SCSS so authenticated shells don’t download all FT/admin CSS.
3. Reduce initial lucide surface / delay icon package.
4. Slim entry chunk (audit what pulls 624 KB).
5. Optionally virtualize huge admin tables.
6. Ignore/clean `backend/tmp` + ensure uploads not indexed by IDE.
7. Font weight subsetting.

---

## 28. Recommended Next Phase

```text
Phase 2A: SVG/font/CSS route-splitting (visual-safe)
Phase 2B: entry-chunk deep dive (vite-bundle-visualizer)
Phase 2C: React profiler on Student/Admin dashboards
Phase 2D: local artifact hygiene (.gitignore backend/tmp, IDE exclude)
```

---

## Safety checklist

| Check | Result |
|---|---|
| Frontend build | PASS |
| Targeted frontend unit tests | PASS (27) |
| Full frontend unit suite | Pre-existing failures unrelated (e.g. evaluation UI assertion) |
| Visual redesign | NONE |
| Required files removed | 0 known |
| Production deploy | NO |
| DB changes | NO |
