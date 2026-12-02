# 03 — Test and regression report

## Isolation

- No Neon / Prisma / production API in Phase 2 validation
- Email unit tests: mocked classification only
- Browser smoke: fail-closed host block + `/api` mocks + Vite preview

## Results

| Suite | Result | Classification |
|-------|--------|----------------|
| `vite build` | PASS (~14s warm) | — |
| `npm run test:unit` | **238 pass / 1 fail** | see below |
| `tests/lazyManageTabs.unit.test.js` | **3/3 PASS** | NEW |
| `npm run test:isolated-browser` | **3/3 PASS** | NEW (Puppeteer + Chrome) |
| Backend Neon suites | SKIPPED | ENVIRONMENT_BLOCKER |

## Failures

| Test | Classification | Notes |
|------|----------------|-------|
| FT eval UI `hides the native file chooser…` | PRE_EXISTING_CONFIRMED | Excel `<input type="file">` vs DOCX-only intent; deferred |

## New Phase 2 regressions

**None.**
