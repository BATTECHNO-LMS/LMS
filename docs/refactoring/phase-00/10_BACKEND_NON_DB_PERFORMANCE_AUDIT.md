# 10 — Backend non-database performance audit

**Not executed:** process start, RSS, event-loop delay, `node --watch`. Those load `dotenv` → `backend/.env` → production Neon (Phase 2A incident). Static analysis only.

## Startup graph

`routes/index.js` eager-loads all modules. Heavy:

| Library | Load | Path |
|---------|------|------|
| ExcelJS | **Eager** via users export + FT evaluation chain | many `*.excel.js` |
| Puppeteer | **Lazy** `loadPuppeteer()` | `analytics/pdfRenderer.js` |
| Firebase Admin | **Lazy** | `pushNotification.service.js` |
| JSZip | on zip routes | FT student reports |
| LibreOffice `soffice` | spawn on demand | evaluation renderer |
| Prisma Client | singleton `config/db.js` | KEEP |

## Sync filesystem on request paths

`readFileSync` in internships PDF, training report PDF/Excel cache, analytics fonts, completion-letter assets, default Excel templates. These are **document generation paths**, not login/list hot paths — still event-loop blocking when used.

## Background

- Session sweeper `setInterval` from `server.js`
- Analytics SSE 8s keepalive per connection
- Notification jobs via admin POST, not node-cron
- No `node-cron` in `src/`

## Middleware

Single stack in `app.js`; duplicate auth mount is routing not double middleware per request (each path hits once).

## Memory / event loop

NOT_MEASURED. Historical production: SIGSEGV + Puppeteer Chromium (separate reliability work). OOMKilled was false.

## Recommendation (future phases)

Lazy-require ExcelJS inside export handlers; keep puppeteer lazy; do not initialize reporting on `/health`.
