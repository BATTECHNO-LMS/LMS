# 13 — GitHub Release and Commit

| Item | Value |
|---|---|
| Repository | `BATTECHNO-LMS/LMS` |
| Feature branch | `fix/eprojecto-v1-production-readiness` |
| Pull request | [#12](https://github.com/BATTECHNO-LMS/LMS/pull/12) |
| Code commits | `9db8ec3e94d29151dba99eefa70e18ca0826eba7`, `f053f310cc56f8b2e24157c2f5e42f2a3109fb0d` |
| `main` | `08102d65a8dd24c8ee45c35319eb88a1cb4d201e`, unchanged |

The pull request was not merged because critical release gates remain open. When they are cleared, merge with an explicit merge commit and keep the feature branch.

## Included work

| Work | Evidence |
|---|---|
| Task System Upgrade phases 1–13 | On `main` since `53596a2`; covered by `test:integration:tasks` |
| Institution recorded lectures and YouTube import | On `main` since `54db37d` |
| Institution course management overhaul | Merged from #10 at `7c1bdda` |
| Administrative actions and activity history | `trainingCourseManagement.service.js` and registered audit actions |
| CI stabilization | Test fixes and Gitleaks configuration from #9 |

Environment files, temporary databases, and build output were excluded from the commits.
