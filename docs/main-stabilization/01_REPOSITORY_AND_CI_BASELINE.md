# 01 — Repository and CI baseline

Date: 2026-12-26 (Asia/Amman)

## Workspace actually inspected

The requested path `D:\LMS` is not present on this machine. The repository checked out here is `/agent/repos/LMS`, which `origin/main` resolves as `BATTECHNO-LMS/LMS`.

| Item | Observed value |
|---|---|
| Branch | `main` tracking `origin/main` |
| HEAD | `fc3c990c9d63dca4f87d86584be3b9af4c057511` |
| Latest commit | 2026-12-09 20:18 Asia/Amman, author `bahaaabufarash`, message `up` |
| Working tree at start | Clean. No uncommitted Task System Upgrade or database reconciliation files were present. |
| `eprojecto-v2` | Gitlink `160000` at `94aae76ccb9c201f0277ff9c8e26298035ce051f`. Directory is empty. No `.gitmodules` URL. Left untouched. |
| Production Neon | Not accessed. |

Because the owner workstation path was unavailable, this run could not inspect or preserve uncommitted work that may exist only on `D:\LMS`.

## Remote CI on `fc3c990`

Workflow run: https://github.com/BATTECHNO-LMS/LMS/actions/runs/48360160896  
Started 2026-12-09 20:19 Asia/Amman. Conclusion: failure.

| Job | Remote result | Verified cause |
|---|---|---|
| frontend | success | Build, no source maps, dist secret-name scan passed. |
| sast-semgrep | success | Job conclusion success. Workflow still marks the job `continue-on-error: true`. |
| backend-unit | failure | 1 failing assertion: `rejects login without portalType (BUG-013)` in `backend/tests/institutionPortal.unit.test.js`. 1422 passed, 1 failed, 3 skipped. |
| backend-empty-db-reproducibility | failure | Schema initialization succeeded. Integration tests failed: assessment submit returned 404; expelled letter download returned 409 instead of 403. |
| dependency-audit | failure | Backend `npm audit --audit-level=high` failed. Frontend audit was skipped because the backend step failed first. Job also has `continue-on-error: true` in the checked-in workflow, but the check conclusion was still `failure`. |
| secret-scan | failure | Scan never ran. `gitleaks/gitleaks-action@v2` exited because `BATTECHNO-LMS` is an organization and `GITLEAKS_LICENSE` is missing. |

## CI configuration

Single workflow: `.github/workflows/ci.yml`.

- Node version in the checked-in workflow: 20.
- Empty-database job uses disposable PostgreSQL 16 and the versioned baseline scripts. It does not use `prisma db push`.
- Secret scan previously used the licensed Gitleaks GitHub Action.

## What this baseline does not claim

Local results after remediation are recorded in `08_COMPLETE_LOCAL_CI_RESULTS.md`. Remote GitHub Actions have not been re-run, because this task forbids push.
