# 14 — Target architecture (incremental)

**Default:** keep React 18, Vite, Express, Prisma, PostgreSQL contracts, Flutter client.

**Do not:** Next.js rewrite, microservices, new BFF, wholesale TypeScript conversion, Tailwind-for-everything.

## Frontend

```
frontend/src/
  app/          providers, router (keep)
  layouts/      shells; hosts become opt-in
  features/     domain modules (keep; stop export * barrels)
  pages/        route files only
  components/   design system: Button, AppModal, DataTable, Pagination, EmptyState
  assets/styles/
    foundation.scss     tokens, reset, typography, layout
    portals/*.scss      lazy per layout
```

- Route-scoped CSS for Field Training, analytics, assessment builder.
- Lucide: import per-icon in nav only; avoid pulling the whole icon set into the first graph if the bundler allows (validate).
- Query hosts: one `DashboardChromeQueries` with shared keys / `staleTime` already 60s.
- Design system consolidation without visual redesign.

## Backend

```
modules/<domain>/
  *.routes.js
  *.controller.js   HTTP only
  *.service.js      split when > ~800 LOC by subdomain
  *.repository.js
```

- Canonical FT: `officialResult` + `policy` + `qualification`; legacy eval remains a named adapter.
- Lazy `exceljs` inside handlers.
- Keep `/api/auth` + `/api/v1` for mobile.
- No schema change for layout/CSS work.

## TypeScript

Optional for **new** files and public API DTOs only.

## CSS Modules

Allowed for new widgets, not a rewrite of `_field-training.scss` in one PR.
