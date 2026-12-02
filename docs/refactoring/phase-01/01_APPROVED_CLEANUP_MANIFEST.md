# 01 — Approved cleanup manifest (Phase 1)

Revalidated 2026-11-29 against working tree HEAD `30e78ee` + untracked owner files (preserved).

| Path or package | Classification | Size | Evidence | References checked | Risk | Action |
|-----------------|----------------|------|----------|--------------------|------|--------|
| `frontend/src/pages/admin/index.js` | SAFE_DELETE | ~60 B | No JS importer; SCSS `@use './pages/admin'` is styles path | grep FE/BE/tests | Low | **DELETE** |
| `frontend/src/pages/auth/index.js` | SAFE_DELETE | ~50 B | Same | grep | Low | **DELETE** |
| `frontend/src/pages/student/index.js` | SAFE_DELETE | ~70 B | Same | grep | Low | **DELETE** |
| `frontend/src/pages/instructor/index.js` | SAFE_DELETE | ~80 B | Same | grep | Low | **DELETE** |
| `frontend/src/pages/reviewer/index.js` | SAFE_DELETE | ~70 B | Same | grep | Low | **DELETE** |
| `lazyPages.js` `HomePage` export | SAFE_UNUSED_EXPORT | n/a | Only definition; router uses `RootRedirect` local Home | grep HomePage | Low | **REMOVE_UNUSED_EXPORT** |
| `backend` dep `resend` | UNUSED_PACKAGE | npm pkg | Zero `require('resend')`; email uses `fetch` | src+scripts | Low | **REMOVE_DEPENDENCY** |
| `features/.../useCountUp.js` vs motion | MERGE_CANDIDATE | — | **Both used** (LandingStats vs PhoneHomeDashboard) | grep | Med | **DEFER** |
| Notification 3→1 lazy aliases | DUPLICATE_WIRING | — | Active routes | router | Low | **DEFER** |
| Root `BATTECHNO_*.md` | HISTORICAL_DOCS | large | Authored reports | — | Low | **DEFER** (no mass move) |
| CLN-001 QA/Risk pages | PRODUCT | — | Unmounted SPA; mobile APIs exist | — | Med | **REQUIRES_OWNER_REVIEW** |
| `_field-training.scss` | KEEP | 199 KB | Global @use | app.scss | High | **KEEP** |
| xlsx/recharts/framer-motion/lucide | KEEP | — | Active | — | High | **KEEP** |
| pdf-parse / mammoth | KEEP | — | Used in FT content extract | — | High | **KEEP** |
| `prepare-landing-illustrations.js` | KEEP | — | Source SVGs present under `assets/images` | fs check | Low | **KEEP** (validated) |
| qa-artifacts watch | GENERATED | — | Already partial gitignore | — | Low | **EXCLUDE_FROM_WATCHERS** + **IGNORE_GENERATED** |
| backend/tmp | GENERATED | — | dockerignore has it; gitignore strengthen | — | Low | **IGNORE_GENERATED** |

Rollback copies: `docs/refactoring/phase-01/rollback-snapshot/`
