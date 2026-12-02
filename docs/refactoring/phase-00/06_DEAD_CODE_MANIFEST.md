# 06 — Dead code manifest

No deletions in Phase 0. Classifications:

- **SAFE_DELETE_CANDIDATE** — none remaining at file level after prior cleanups (CLN-002/003 already gone).
- **LIKELY_UNUSED** — unused page barrels; unused `HomePage` lazy export.
- **MERGE_CANDIDATE** — dual `useCountUp`; notification lazy aliases.
- **LEGACY_ACTIVE** — mobile-only QA APIs; FT legacy scoring; dual `/api/auth`.
- **REQUIRES_OWNER_REVIEW** — unmounted QA/Risk web pages (CLN-001); root historical markdown reports.
- **KEEP** — FT SCSS, lucide, xlsx, recharts, all modules with routes or mobile callers.

See `manifests/dead-code-candidates.csv`.

## Verification rules used

1. Router + lazyPages
2. Grep of imports (js/jsx/dart)
3. Dynamic `import()`
4. Mobile `api_endpoints.dart`
5. Tests / scripts
6. CSS `@use` graph

A missing import is **not** enough if tests, Dart, or nested mounts exist.

## Unused dependencies

| Package | Usage | Phase 1 |
|---------|--------|---------|
| `xlsx` (FE) | `analyticsExport.js` | KEEP |
| `react-icons` | landing `fi` | KEEP (or replace with lucide later) |
| `tailwindcss` | `landing-tailwind.css` imported only by Home | KEEP |
| `sharp` (FE **dev**) | image pipeline in prior Phase 2A | KEEP until asset phase |
| `resend` npm vs fetch in `email.service.js` | fetch used | LIKELY unused package — verify before remove |
| `pdf-parse` / `mammoth` | eval/upload paths | KEEP until grep in Phase 1 |

## Estimated safe cleanup

Source: **&lt; 50 KB**. Runtime JS/CSS: **~0**. Repo docs/qa-artifacts: optional archive, not runtime.
