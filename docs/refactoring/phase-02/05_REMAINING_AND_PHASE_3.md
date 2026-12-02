# 05 — Remaining work and Phase 3 proposal

## Remaining after Phase 2

| Item | Notes |
|------|-------|
| FT eval UI assertion vs Excel input | Deferred contract narrowing |
| Lucide in initial modulepreload (~63 KB) | Phase 4 |
| Global CSS 433 KB / FT SCSS 199 KB | Phase 3 styling |
| Further ManageEvaluationTemplateTab internal split | Optional; already lazy-loaded as a chunk |
| AuthProvider still wraps public tree | Cost reduced; further split needs measured public-only bundle |
| Request orchestration / dashboard duplicate GETs | Phase 6 |
| React Profiler / INP on real auth flows | Expand isolated fixtures |

## Phase 3 — Styling architecture (proposal only — do not execute now)

1. Split `app.scss` / `_field-training.scss` into route-scoped stylesheets loaded with FT routes  
2. Keep design tokens; no visual redesign  
3. Measure initial CSS raw/gzip before/after with same Vite method  
4. Preserve RTL/LTR and branding  
5. Do not migrate SCSS→CSS Modules wholesale unless proven safe per file  

Expected benefit: reduce **initial CSS ~433 KB** for non-FT public routes without changing FT visuals when FT CSS loads with FT chunks.
