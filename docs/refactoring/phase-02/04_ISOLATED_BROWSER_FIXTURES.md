# 04 — Isolated browser fixtures

## Location

`frontend/tests/isolated-browser/`

| File | Role |
|------|------|
| `fixtures/users.cjs` | Synthetic admin/student + envelope helper |
| `mockApi.cjs` | Playwright-oriented route mock + session inject |
| `run-smoke-puppeteer.cjs` | Runnable smoke (uses backend `puppeteer` + system Chrome) |
| `playwright.config.cjs` / `auth-routes.smoke.spec.cjs` | Optional Playwright config (requires `@playwright/test`) |

## Guarantees

- Does **not** call production Neon or `eprojecto.com`
- Aborts blocked hosts
- Uses local Vite preview only
- Synthetic JWT string is not a real credential

## Run

```bash
cd frontend
npm run build
npm run test:isolated-browser
```

## Coverage

| Route | Status |
|-------|--------|
| `/admin/field-training/opportunities/:id/manage` | PASS (shell) |
| `/student/field-training/:id` | PASS (shell) |
| `/` public home | PASS |
| Deep tab interactions / mutations | NOT_TESTED (fixtures are smoke-level) |
