# 10 — Remaining refactoring candidates

Carried from Phase 0; **not** executed in Phase 1.

| ID | Candidate | Target phase |
|----|-----------|--------------|
| DUP-COUNTUP | Merge dual `useCountUp` after consumer audit | Phase 2 / shared hooks |
| CLN-001 | Unmounted QA/Risk SPA pages — owner decision | Compatibility phase |
| DOC-ARCH | Archive root `BATTECHNO_*.md` with link updates | Docs hygiene (optional) |
| FT-EVAL | Split `fieldTrainingEvaluation.service.js` (~3490 LOC) | Dedicated FT service phase |
| FT-UI | Decompose ManageEvaluationTemplateTab / Admin FT manage | Phase 2 |
| CSS-FT | Split `_field-training.scss` (199 KB) | Phase 3 |
| BUNDLE | Lucide / Recharts / Framer lazy boundaries | Phase 2–4 |
| AUTHZ | Consolidate duplicated authorization helpers | Security-aware later phase |
| API-RETIRE | Endpoint retirement | Dedicated compatibility phase only |

Canonical FT score invariant remains: Attendance 20 + POST 20 + Tasks 40 + Behavior 20 = 100; PRE diagnostic-only.
