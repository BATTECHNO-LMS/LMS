# Phase 3 — Executive summary

**Status:** PARTIAL  

Global CSS reduced from **432.94 KB → 225.52 KB** raw (Vite) / **67.62 → 36.80 KB** gzip by removing Field Training, analytics, assessment-builder, and related feature styles from `app.scss` and loading them via feature entry points.

## Key outcomes

| Change | Effect |
|--------|--------|
| Remove FT + eval/reports/assessment-builder from global | FT CSS chunk **194.54 / 30.29 KB** on FT routes only |
| Analytics route-scoped | **19.26 / 4.38 KB** analytics chunk |
| Assessment builder (courses) | **19.13 / 4.42 KB** when course editors load |
| Home landing CSS | Unchanged (already route-scoped Tailwind) |

**Not done / limitations:** Full mechanical split of `_field-training.scss` into dozens of partials deferred (cascade risk). Student portal loads FT CSS via `StudentLayout` (attendance popup). Authenticated pixel visual regression incomplete → PARTIAL. No CSS Modules mass conversion. No redesign.

## Validation

- Build PASS; unit 238/1 PRE_EXISTING; isolated browser smoke PASS  
- Phase 1/2 work preserved; no DB/prod/commits  
