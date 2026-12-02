# 01 — System architecture map

## Runtime topology

```mermaid
flowchart TB
  User[Browser]
  HostNginx[Host Nginx TLS]
  FeNginx[Frontend container Nginx :8080]
  Express[Express API :4000]
  Prisma[Prisma singleton]
  Neon[(PostgreSQL Neon — out of scope)]
  R2[Cloudflare R2]
  Resend[Resend]
  YT[YouTube Data API]
  Gemini[Gemini]
  Mobile[Flutter app]

  User --> HostNginx
  HostNginx --> FeNginx
  FeNginx -->|/api /uploads| Express
  Mobile -->|/api/auth /api/v1| Express
  Express --> Prisma --> Neon
  Express --> R2
  Express --> Resend
  Express --> YT
  Express --> Gemini
```

Production path after 2026-11-29 directory migration: `/root/eprojecto` (documented separately). This Phase 0 audit is **local repository only**.

## Frontend bootstrap

```mermaid
flowchart TD
  HTML[index.html + Google fonts]
  Main[main.jsx]
  App[App.jsx]
  Prov[AppProviders]
  QC[QueryClientProvider]
  Auth[AuthProvider]
  Tenant[TenantProvider]
  Router[AppRouter Routes]
  Lazy[lazyPages.js]

  HTML --> Main
  Main -->|app.scss global| App
  App --> Prov
  Prov --> QC
  Prov --> Auth
  Prov --> Tenant
  App --> Router
  Router --> Lazy
```

**Entry:** `frontend/src/main.jsx`  
**Router:** React Router v6 `BrowserRouter` + `Routes` (`frontend/src/app/router/index.jsx`). No data router.  
**Almost all pages:** `React.lazy` via `lazyPages.js`.  
**Eager:** `AuthLayout`, `PortalPickerPage`, `RootRedirect`, route guards.

## Typical authenticated request

```mermaid
sequenceDiagram
  participant UI as React page
  participant AX as apiClient axios
  participant NGX as Host/FE Nginx
  participant MW as Express middleware
  participant CTL as Controller
  participant SVC as Service
  participant REPO as Repository
  UI->>AX: GET/POST with Bearer
  AX->>NGX: /api/v1/...
  NGX->>MW: requestId, cors, helmet, limiter, auth, authorizeRoles
  MW->>CTL: validated body
  CTL->>SVC: business rules
  SVC->>REPO: Prisma
  REPO-->>UI: JSON envelope success/data
```

## Backend layering

| Layer | Location |
|-------|----------|
| HTTP | `backend/src/server.js`, `app.js` |
| Routes | `src/routes/index.js` + `modules/**/**.routes.js` |
| Auth duplicate mounts | `/api/auth` **and** `/api/v1/auth` (same router — **keep**; mobile uses `/api/auth`) |
| Middleware | requestId → helmet → logger → auth → authorize → validate |
| Domain | `modules/*/ *.service.js` |
| Data | `*.repository.js` + Prisma |
| Cross-cutting | `shared/services`, `utils`, `config` |

## Storage

Uploads: Compose bind `./storage/uploads` → `/app/uploads`; product files primarily **R2** (`STORAGE_BACKEND=r2`). Local disk holds completion letters / report exports.

## Security invariants (must survive refactor)

- Server-authoritative `authorizeRoles` + university/organization scope
- Missing scope ≠ global access
- MFA, OTP, session sweeper, rate limits
- File ACL (`/uploads` behind authenticate; FT/private prefixes blocked as static)
- Mobile JWT `Authorization: Bearer` + `{success,data}` envelope
