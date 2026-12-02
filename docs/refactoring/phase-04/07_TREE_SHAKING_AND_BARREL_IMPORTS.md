# 07 — Tree-shaking and barrels

- Lucide named imports already used; forcing a vendor chunk defeated per-route shaking.
- `features/fieldTraining/index.js` barrel unchanged (still used by many pages).
- No mass barrel rewrite (risk).
