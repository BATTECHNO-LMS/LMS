# 07 — Final performance results (Gate H)

## Browser (local Express + disposable PG / Vite)
| Route / metric | Value |
|----------------|-------|
| Student dashboard median LCP (CLS lab, mock API layout) | **1004 ms** |
| Student dashboard median CLS | **0.00495** |
| Student dashboard initial API (real) | **11** |
| Route-ready time (real net measure) | ~17.5 s cold Vite first paint window |
| Bundle entry | 287.46 / 83.65 kB gzip — within soft budgets |
| Initial JS graph | 547.60 / 167.50 kB gzip — within soft budgets |
| Initial CSS | 226.90 kB |
| Asset budget | OK |

## Backend
Not a production Neon capacity claim. Disposable PG only. FT terminal + auth/tenant runners exercised successfully with low error rates on critical paths. Residual: some CMS columns (`announcements.blocks_usage`, `user_guides.version`, `managed_popups.cta_label`) reported missing vs current Prisma client during chrome fetches — schema/client drift to resolve before production (no new migration created this phase per freeze).

Local results ≠ production Neon performance.
