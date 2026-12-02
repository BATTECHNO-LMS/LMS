# 11 — Phase 2 frontend refactoring proposal

**Do not execute Phase 2 in this session.** Strategy remains KEEP_AND_INCREMENTALLY_MODERNIZE (React + Vite).

## Goals

1. Reduce mega-page / mega-tab complexity without changing URLs or visual identity.
2. Isolate providers and request ownership to cut unnecessary re-renders.
3. Establish authenticated browser fixtures so Phase 0 gaps (rendering / interaction measurements) can be closed safely.

## Priority file list

| File (approx) | Expected Phase 2 change |
|---------------|-------------------------|
| `AdminFieldTrainingManagePage` (+ tabs) | Extract tab containers; keep route path |
| `ManageEvaluationTemplateTab.jsx` | Split editor / preview / publish concerns |
| `AdminFieldTrainingPage.jsx` | Thin page shell + feature modules |
| `StudentFieldTrainingDetailPage.jsx` | Section components; preserve score display |
| App / portal providers | Split context by domain (auth, FT, notifications) |
| Router organization | Group by portal; no public URL changes |
| Shared components | Clarify presentational vs container ownership |

## Controlled request orchestration

- Document which pages fire duplicate GETs on mount.
- Introduce shared query ownership only where duplication is proven (no blanket React Query migration required).

## Isolated authenticated fixtures required

Phase 0 could not measure authenticated routes safely. Phase 2 needs:

| Fixture | Purpose |
|---------|---------|
| Synthetic admin session (mock API or local stub) | Admin FT manage, users, analytics smoke |
| Synthetic student session | Student FT detail, opportunities, assessments |
| Network-isolated MSW / fixture server | No Neon, no production Host |
| RTL + LTR snapshots | Visual parity after splits |
| Cold/warm Vite preview metrics | Re-render / chunk timings |

Until those fixtures exist, authenticated routes remain **NOT_TESTED**, not PASS.

## Out of scope for Phase 2

- Next.js migration
- API retirement
- SCSS → CSS migration
- Mega-service backend splits (separate phase)
- Dependency upgrades / Lucide icon tree-shaking campaigns beyond clear lazy boundaries
