# 17 — Remaining Blockers

## Critical

1. **Historical credential exposure.** Rotation or revocation of the Neon credential committed in `e4f58d6` is unverified. See `10_SECURITY_AND_CREDENTIAL_STATUS.md`.
2. **No Neon recovery point.** Neon console or API access is required. See `11_NEON_RECOVERY_POINT.md`.
3. **No production host access.** SSH to the VPS was refused. See `14_RENDER_DEPLOYMENT_RESULTS.md`.
4. **CI workflow update not applied.** The publishing credential lacks the `workflow` scope, so `secret-scan` still fails on the Gitleaks action license. An owner with workflow permission should copy `.github/proposed/ci.yml` to `.github/workflows/ci.yml`.

## Noncritical limitations

- Automated code execution remains disabled because no hardened execution environment exists.
- Dependency audit remains advisory. See `10_SECURITY_AND_CREDENTIAL_STATUS.md`.
- Generated institutional report exports remain in Arabic.
- Admission does not automatically enroll accepted applicants into Field Training or courses.
- Rolling back to `54db37d` requires that no task uses HYBRID, AUTOMATED, or LIVE.
- The legacy Render service is still running and its configuration is unknown.
