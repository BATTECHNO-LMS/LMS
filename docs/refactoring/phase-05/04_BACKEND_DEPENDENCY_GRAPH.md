# Backend dependency graph (summary)

## Findings

| Module | Dependency | Problem | Evidence | Action | Risk |
|--------|------------|---------|----------|--------|------|
| excel report modules | `exceljs` top-level | Eager heavy import | 9 files `require('exceljs')` | Lazy `getExcelJS()` | Low |
| `pdfRenderer` | puppeteer | Already deferred | dynamic require | Keep | — |
| `fieldTrainingEvaluation.service` | prisma + many siblings | Large orchestrator | 3.3k+ LOC | Extract helpers; keep facade | Medium |
| `env.js` | dotenv → `.env` | Neon leak into tests | Prior audit | Skip dotenv when isolated | Low |
| shared → feature | some shared utils import FT | Coupling | Phase 0 | No change this phase | — |

## Circular dependencies

No new circular dependencies introduced. Full automated cycle detection deferred as remaining debt.