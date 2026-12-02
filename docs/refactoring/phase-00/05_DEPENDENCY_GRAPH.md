# 05 — Dependency graph

## Frontend boot (REQUIRED_AT_BOOT)

| Module | Class |
|--------|--------|
| `main.jsx`, `App.jsx`, providers | REQUIRED_AT_BOOT |
| `app.scss` → 50 partials including `_field-training.scss` | ACCIDENTALLY_GLOBAL (FT/analytics/assessment CSS) |
| `i18n/index.js` | REQUIRED_AT_BOOT |
| `queryClient.js` | REQUIRED_AT_BOOT |
| `AuthProvider` | REQUIRED_AT_BOOT (public pages still wrap) |
| `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `lucide-react`, `i18next` | REQUIRED_AT_BOOT (modulepreload) |

## After auth (REQUIRED_AFTER_AUTH)

`BaseDashboardLayout`: navbar, sidebar, `ContentCmsHosts`, `FieldTrainingTourHost`, notification bell.

## Route-specific / deferrable

| Lib | Class | Evidence |
|-----|--------|----------|
| `recharts` | ROUTE_SPECIFIC | 5 files; 408 KB chunk |
| `framer-motion` | ROUTE_SPECIFIC | landing + auth; 128 KB; **not** in index.html preload |
| `xlsx` | ROUTE_SPECIFIC | `analyticsExport.js` only |
| `react-icons` | ROUTE_SPECIFIC | 8 landing files; 8.9 KB chunk |
| `qrcode` | ROUTE_SPECIFIC | attendance QR |
| Home CSS (tailwind landing) | ROUTE_SPECIFIC | 70 KB extra CSS |

## Backend startup graph

`server.js` → `app.js` → `routes/index.js` **eager-requires every module**. Therefore ExcelJS pulls in when users/FT/analytics controllers load. Puppeteer: lazy `loadPuppeteer()`. Firebase Admin: lazy in `pushNotification.service.js`.

## Circular dependencies

**NOT_MEASURED** with madge (no extra packages). Suspected:

- `features/*` barrels (`export *`)
- `RegisterForm` → `pages/auth` (features → pages)
- `designSystem` → `analytics` KPI card

## Query defaults

`staleTime` 60s, `refetchOnWindowFocus: false`, query retry ≤2 except 4xx/429, mutations retry 0. Axios GET one retry on 502–504 (not auth mutations).
