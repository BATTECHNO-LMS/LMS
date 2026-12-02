# PDF, Excel, and file processing

## Excel

- Lazy load via `backend/src/shared/lazy/exceljs.js`.
- Workbook generation APIs unchanged (headers, Arabic text, downloads).
- Unit: `lazyExceljs.unit.test.js` PASS; existing excel evaluation unit tests remain in suite.

## PDF

- Puppeteer lifecycle already deferred; no template/font/stamp changes.
- Completion-letter Arabic glyph failure PRE_EXISTING (not introduced by Phase 5).

## ZIP / uploads

No streaming rewrite this phase; contracts preserved.