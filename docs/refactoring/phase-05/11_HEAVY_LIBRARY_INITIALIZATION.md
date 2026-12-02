# Heavy library initialization

| Library | Before | After | Evidence |
|---------|--------|-------|----------|
| ExcelJS | Top-level require in 9 modules | `getExcelJS()` on use | Boot: `exceljsLoadedAtBoot=false` |
| Puppeteer | Already lazy in `pdfRenderer` | Unchanged | Boot: `puppeteerLoadedAtBoot=false` |
| JSZip / mammoth | On feature paths | Unchanged | — |

First ExcelJS use cost ~330 ms (measured); cached ~0.1 ms.