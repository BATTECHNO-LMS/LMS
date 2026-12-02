# Target backend architecture

Incremental modularization under existing Express layout. Reference modules (`auth`, `users`, `fieldTraining`, `trainingPrograms`, …) already exist under `backend/src/modules/`.

## Phase 5 approach

- Prefer extraction beside existing entry points over mass relocation.
- Keep route → controller → service → repository contracts.
- Shared lazy infrastructure: `backend/src/shared/lazy/exceljs.js`.
- Evaluation domain already multi-file; facade remains `fieldTrainingEvaluation.service.js`.

## Not done

Mass move into `infrastructure/` or Nest-style DI.