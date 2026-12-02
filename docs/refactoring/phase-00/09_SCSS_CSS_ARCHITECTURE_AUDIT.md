# 09 — SCSS / CSS architecture audit

## Facts

- **54** CSS/SCSS files under `frontend/src`.
- Single global entry: `main.jsx` → `app.scss` (50 `@use` lines).
- Route-specific: Home (`landing-tailwind.css` 41 KB source, `landing-backgrounds.css`, `phone-device.css`) and Internship Journey (`internship-journey.css` 35 KB).
- Tailwind is **not** the app design system; it is **homepage-scoped** (`#battechno-landing`).
- App UI is SCSS + BEM-ish (`btn`, `data-table`, `layout--dashboard`).

## Ownership

| File / group | Owner class |
|--------------|-------------|
| `abstracts/*`, `base/*` | GLOBAL_FOUNDATION / DESIGN_TOKENS |
| `components/_buttons,_forms,_cards,_tables,_modals,_design-system` | SHARED_UI |
| `pages/_auth` | AUTHENTICATION |
| `layouts/*`, `pages/_dashboard` | SHARED_UI |
| `pages/_student`, `_instructor`, `_admin-pages`, `_crud-pages` | portal-specific but **compiled globally** |
| `pages/_field-training.scss` (199 KB) | FIELD_TRAINING but **GLOBAL** |
| `pages/_analytics.scss` + analytics components | ANALYTICS, global |
| `pages/_assessment-builder.scss` | ROUTE_SPECIFIC, still global |
| Home landing CSS | PUBLIC_WEBSITE (already split) |

## Runtime CSS

Production global CSS **433 KB / 68 gzip** — slightly **heavier** than the historical 423/66.

Field Training SCSS is ~46% of the largest source stylesheet and is downloaded even on `/login`.

## Effects

`backdrop-filter` appears in FT, modals, design-system, admin-pages, landing, assessment-builder. No `transition: all` matches.

## Proposed (not executed)

1. Keep SCSS and ivory/navy/champagne tokens.
2. Split `app.scss` into foundation + lazy portal sheets (`field-training`, `analytics`, `assessment-builder`, `training-evaluation`).
3. Optional CSS Modules only for new isolated widgets.
4. Do not convert the whole app to Tailwind.

Visual identity must remain; this is ownership/loading, not a redesign.
