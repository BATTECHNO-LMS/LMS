# 20 — GitHub PR, CI, and Release Gates

Repository: `BATTECHNO-LMS/LMS`  
Baseline: `main` at `54db37d`  
Feature branch: `feat/institution-course-management-overhaul`

## CI configuration

Workflow `.github/workflows/ci.yml` runs on push to `main`/`master`/`develop` and on pull requests targeting those branches. A feature-branch push alone does not deploy production. There is no GitHub Actions production deploy workflow.

## Current remote CI

Latest `main` run `51960315430` failed: `backend-unit`, `backend-empty-db-reproducibility`, `secret-scan`, `dependency-audit`.

Feature branch `feat/institution-course-management-overhaul` was pushed at `440cb4a`. Pull request: https://github.com/BATTECHNO-LMS/LMS/pull/10

PR #10 CI run `51971856197` failed: `backend-unit`, `backend-empty-db-reproducibility`, `secret-scan`, `dependency-audit`. `frontend` and `sast-semgrep` passed.

Open PR #9 `fix/main-ci-stabilization` is conflicting and `secret-scan` failed.

`main` is not branch-protected. Required checks are not configured. Merge is still blocked by the owner instruction not to merge while required certification and production gates fail.

## Secret scanning

`secret-scan` is failing on `main` and PR #9. Historical credential exposure was not rotated under this task. Production release remains blocked until the owner verifies rotation/revocation through authorized evidence.

## Local tests

See `17_BROWSER_E2E_AND_REGRESSION_RESULTS.md`. Local success is not a substitute for remote CI.
