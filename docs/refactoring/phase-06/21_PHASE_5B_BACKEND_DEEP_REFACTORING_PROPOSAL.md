# Phase 5B proposal — Backend deep refactoring (DO NOT EXECUTE)

## Priority (maintainability + confirmed hotspots)

1. `fieldTrainingEvaluation.service.js` — continue domain extraction behind facade.
2. `trainingPrograms.service.js` / `fieldTraining.service.js` / `workflowService.js` — characterization-first splits.
3. Document generation CPU/memory under concurrency.
4. Remaining duplicate domain logic only when equivalence proven.

Separate maintainability from measured network gains (Phase 6). Do not split solely for LOC.
