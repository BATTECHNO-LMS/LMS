# 16 — Phase 1 safe cleanup proposal (approval gate)

**Do not execute until owner approval.** Mix nothing uncertain into the delete list.

## A. Confirmed / high-confidence (still verify grep on execution day)

| Item | Action | Runtime effect | Risk |
|------|--------|----------------|------|
| `frontend/src/pages/{admin,auth,student,instructor,reviewer}/index.js` if still unused | Delete barrels | none | Low |
| Unused `HomePage` export in `lazyPages.js` | Remove export | none | Low |
| Duplicate notification lazy aliases | Document or alias routes; do not delete page | none | Low |
| `docs` / root `BATTECHNO_*.md` | **Move** to `docs/archive/` (not delete) | none | Low |
| `.gitignore` already has dist/coverage | Add watcher ignores for `qa-artifacts/**` in Vite if missing | DX | Low |

## B. Not in Phase 1 delete list

- Any Field Training file
- `_field-training.scss`
- `xlsx`, `recharts`, `framer-motion`, `react-icons`
- Backend routes without frontend callers (mobile/QA)
- `qa-artifacts` content (keep; ignore binaries)
- Untracked seed/pre-2026 scripts (owner work)
- `resend` package until import audit in Phase 4

## C. Unused exports

Only `HomePage` in `lazyPages.js` plus possibly unused named exports inside barrels. Full export-level knip was **not** run (would need a new tool).

## D. Estimated reduction

| Kind | Estimate |
|------|----------|
| Repository source | &lt; 50 KB |
| Production JS/CSS | **0 KB** |
| Runtime improvement | **none expected** |

## E. Validation

- `frontend` unit tests (isolated)
- `grep` for deleted barrels
- `vite build` still succeeds
- Router still loads Home via `RootRedirect`

## F. Rollback

Git revert of the cleanup commit. Phase 1 must not include behavior changes.

## G. Owner review required

CLN-001 unmounted QA/Risk pages — mount or backlog; do not delete without product decision.
