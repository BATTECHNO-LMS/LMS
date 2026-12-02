# Middleware and validation

## Inventory (existing)

Auth / session, authorization, tenant/org scope, rate limit, request ID, CORS, helmet, multer uploads, error handler — unchanged order.

## Phase 5

- No middleware reordering.
- No validation library replacement.
- Tenant isolation unit tests (`organizationScope`, `universityScope`) still PASS under isolation preload.

## Deferred

Global middleware deduplication audit beyond documentation.