# 12 — Technical debt register

| ID | Cat | Description | Perf | Maint | Sec | Phase | Tests |
|----|-----|-------------|------|-------|-----|-------|-------|
| TD-01 | CSS | Global `app.scss` includes FT/analytics/assessment CSS | HIGH | HIGH | none | 3 | visual RTL/LTR |
| TD-02 | JS | Lucide in initial modulepreload | HIGH | MED | none | 4 | nav icons |
| TD-03 | JS | Entry 555 KB still oversized | HIGH | MED | none | 4 | build budget |
| TD-04 | React | FT Manage 305 KB god-chunk | MED | HIGH | none | 2 | FT manage smoke |
| TD-05 | React | BaseDashboardLayout always fetches CMS+tour+bell | MED | MED | none | 6 | mock request count |
| TD-06 | Poll | Attendance/QR 7s; admin FT 20s default | MED | LOW | rate-limit | 6 | attendance |
| TD-07 | BE | Eager ExcelJS at process import | LOW-MED | MED | none | 5 | export unit |
| TD-08 | Arch | `fieldTrainingEvaluation.service.js` 144 KB | none | HIGH | if split wrong | 5 | eval unit suite |
| TD-09 | Arch | Dual scoring engines (official vs legacy) | none | HIGH | scoring | 5 | policy+legacy tests |
| TD-10 | Dup | Buttons/modals/tables/pagination | LOW | MED | none | 2 | visual |
| TD-11 | Route | Notification 3 URLs → 1 page | none | LOW | none | 1 | nav |
| TD-12 | Mobile | Push compile-off; unused Dart endpoints | none | LOW | none | 8 | mobile parity |
| TD-13 | DX | Vite+Sass HMR; 54 SCSS; large FT file | DEV | MED | none | 3 | HMR timing |
| TD-14 | Docs | Dozens of root BATTECHNO_*.md | none | MED | none | 1 | none |
| TD-15 | Test | Integration tests need DB; Phase 0 skipped | none | MED | none | 8 | isolate test env |
| TD-16 | Retry | Axios GET retry on 502 can stampede | MED | LOW | none | 6 | apiClient tests exist |
| TD-17 | Fonts | Dual Google families 4 weights | LOW | LOW | none | 7 | LCP |
| TD-18 | BE | Sync readFileSync on PDF/letter paths | LOW | LOW | none | 5 | letter tests |
| TD-19 | Product | Unmounted QA/Risk web CRUD | none | MED | none | owner | — |
| TD-20 | DX | `backend/.env` is production Neon | n/a | HIGH | HIGH | 8 | testDatabaseGuard |

**Critical (refactor safety, not Cosmetics):** TD-09 scoring dual-path, TD-20 env isolation, TD-01 CSS global cost.

**High:** TD-01, TD-02, TD-03, TD-04, TD-08, TD-20.

Scoring formula must remain Attendance 20 / POST 20 / Tasks 40 / Behavior 20. PRE excluded. Hours are completion gates.
