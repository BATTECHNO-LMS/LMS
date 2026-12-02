# 03 — Unused code removal report

## Removed exports

| Location | Export | Evidence |
|----------|--------|----------|
| `frontend/src/app/router/lazyPages.js` | `HomePage` | Only definition site; `RootRedirect` lazy-loads `Home.jsx` independently |

## Removed imports / variables / branches

None beyond the deleted barrel files themselves (each was a single re-export).

## Deferred

| Item | Why |
|------|-----|
| Dual `useCountUp` | LandingStats → features hook; PhoneHomeDashboard → motion hook |
| NotificationRulesPage triple lazy aliases | Active routes; document only |
| Unmounted QA/Risk pages | Owner/product (CLN-001) |
