# Training programs and workflow

## Reviewed sizes

| File | Approx size | LOC |
|------|------------:|----:|
| `trainingPrograms.service.js` | 87 KB | 2316 |
| `fieldTraining.service.js` | 79 KB | 1994 |
| `fieldTraining.workflowService.js` | 77 KB | 2058 |

## Decision

**No aggressive split in Phase 5.** Responsibilities are intertwined with authorization, notifications, and Prisma transactions. Further extraction requires dedicated characterization per transition.

Workflow transition tests (`fieldTraining.workflow.test.js`) remain the contract gate — left unchanged.