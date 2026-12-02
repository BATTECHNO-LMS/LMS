# 13 — Test and regression coverage

## Inventory

| Suite | How | Isolation | Phase 0 |
|-------|-----|-----------|---------|
| Frontend `npm run test:unit` | node:test on listed files | No dotenv/Neon | **Not executed** this pass (time); scripts are local file asserts — SAFE to run later |
| Backend `npm run test:unit` | long file list | **UNSAFE** if any test loads `config/env` / Prisma | **Not executed** |
| Backend `test:integration` | requires DB helper | **UNSAFE** vs production `.env` | **Not executed** |
| Playwright FT QA | `qa/field-training/playwright` | may hit APIs | **Not executed** |
| Mobile | none in repo npm | — | — |

## Strong existing coverage (files exist)

- FT official result, policy, qualification, completion letters, recorded lectures, Excel evaluation, Mutah templates
- Auth/MFA/sessions/OTP/email delivery
- Authorization characterization (super_admin, program_admin freeze, academic scope)
- Files ACL, CORS, R2 checksum
- Landing stats cache, internship journey public
- Frontend FT UI presentation tests, apiClient retry, register form

## Gaps

- No visual regression suite
- No isolated MSW dashboard request-count test
- No React Profiler fixtures
- Mobile contract tests vs live envelope
- Backend startup/ExcelJS lazy tests

## Visual baseline

**NOT created.** Rendering authenticated dashboards needs fixtures; hitting production is forbidden; Vite preview would proxy `/api` to localhost:4000.

## Pre-existing failures

Unknown this session (suites not run).
