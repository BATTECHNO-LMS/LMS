# 02 — Field Training terminal lifecycle (Gate A)

## Execution
Real HTTP → Express → Prisma → disposable PostgreSQL (`qa/phase-08c/scripts/ft-terminal-lifecycle.cjs`).

## Result
**31/31 PASS** — `manifests/ft-terminal-lifecycle.json`

| Area | Result |
|------|--------|
| PRE publish+submit | PASS (score 100) |
| POST publish+submit | PASS (score 100) |
| Attendance 5/5 present | PASS (100%) |
| Final task submit+grade | PASS (40/40) |
| Professional ratings | PASS |
| Recorded lecture watch/heartbeat | PASS; attendance PRESENT |
| Hours 140 | PASS |
| Eligibility | **eligible**; finalScore **100** (20/20/40/20) |
| Completion letter | Issued; PDF **~399KB** `%PDF` |
| Student letter download | PASS |
| Ineligible letter denial | PASS (`COMPLETION_LETTER_NOT_ELIGIBLE`) |
| Evaluation template PDF report | 409 `FIELD_TRAINING_EVALUATION_TEMPLATE_MISSING` (no university template seeded; letter PDF still issued) |

Canonical scoring preserved. PRE diagnostic only. Hours gate, not score component.

**FT terminal: CLOSED** for executed lifecycle (evaluation-template Word/Excel report remains environment-data dependent).
