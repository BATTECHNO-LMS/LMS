# 15 — Refactoring roadmap (not executed)

## Phase 1 — Deep project cleanup (next)

Unused barrels/exports, doc hygiene, gitignore/watcher, verify leftover CLN items. **No visual/CSS moves.**

## Phase 2 — Frontend architecture

Split Admin FT Manage tabs into lazy inner chunks; extract design-system primitives; shrink AuthProvider public cost if measured.

## Phase 3 — Styling architecture

Split `app.scss`; lazy FT/analytics CSS; keep tokens; optional CSS Modules.

## Phase 4 — JS and dependencies

Lucide strategy; entry budget; confirm xlsx/recharts remain lazy; evaluate `resend` npm unused.

## Phase 5 — Backend architecture

Split mega-services; lazy ExcelJS; document scoring adapters; no behavior change.

## Phase 6 — Request orchestration

Dashboard chrome query batching; QR poll vs SSE; axios 502 retry budget.

## Phase 7 — Assets

Font subset; duplicate PNG/WebP; illustration compression.

## Phase 8 — Regression

FT scoring tests, authz tests, mobile envelope, visual RTL/LTR, mock request counts.

## Phase 9 — Deploy

Staging `/root/eprojecto`, rollback images, no Neon region work in this program unless separately authorized.

Each phase: isolated tests first; no production DB; no drive-by scoring edits.
