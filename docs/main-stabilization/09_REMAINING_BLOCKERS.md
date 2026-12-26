# 09 — Remaining blockers

## Blocks an honest secret-scan pass

1. The Neon database password committed in `backend/env.example` is still in git history, starting at `e4f58d6`.
2. The credential may still be active. It was not tested against Neon.
3. Owner authorization is required before password rotation and before any history rewrite.
4. After rotation, the owner should confirm the history scan is clean or explicitly accept residual historical exposure.

## Not certified

- Production schema compatibility with Neon.
- Application startup against production.
- PDF generation with Puppeteer 25 on the CI Node 20 runtime. Puppeteer 25 declares Node `>=22.12.0`.
- GitHub Actions on the remediated tree, because push is forbidden.

## CI note after the first branch push

The first GitHub Actions run on `86832ea` failed `backend-unit` and `backend-empty-db-reproducibility` during `npm ci`. `bcrypt@5.1.1` could not extract its prebuilt binary after `tar` was overridden to 8.2.1. `secret-scan` failed on the historical Neon URL, which is the unresolved exposure above.

## Residual non-blocking findings

- Backend audit still reports 2 moderate `uuid` findings through `exceljs`. They do not fail `--audit-level=high`.
- Local Semgrep CLI with `p/owasp-top-ten --error` exited 1 and reported 31 findings, including mutable GitHub Action tags. The checked-in SAST job uses `semgrep/semgrep-action@v1` and `continue-on-error: true`. The last remote SAST job on `fc3c990` succeeded. Local CLI output is not treated as a new remote result.
- PR #8 remains an open draft. Closure is recommended and was not performed.

## Owner workstation

Uncommitted work that exists only on `D:\LMS` was not visible here and was not modified.
