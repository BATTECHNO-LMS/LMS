# 06 — Authorization and Tenant Security

No permission was added and none was weakened for business data.

## Scope fixes (data the reviewer should NOT have seen)

| ID | Endpoint | Before | After |
|---|---|---|---|
| D-01 | dashboard, university report, students, opportunities, opportunity detail | Reviewer saw every application of the university (A1/A2: 7) | Only assigned applications (A1: 3, A2: 2) |
| D-02 | evaluation supervisor groups | No university filter on multi-university opportunity | Limited to reviewer's university + assignment |
| D-03 | recorded-lectures progress roster | All participants of the opportunity | Reviewer's university ∩ assigned set |
| D-04 | evaluation list (`generated=no`) | Scoped by opportunity owner | Scoped by student's university |

## Read-only guard: self-service allowlist (D-17)

`enforceReviewerReadOnly` blocked *every* reviewer POST, including the reviewer's own session heartbeat. Effect: `POST /auth/session/activity` → 403 on every page, so `last_activity_at` never advanced and active reviewers were logged out by the idle timeout; navigation audit, onboarding-tour progress and popup/announcement dismissals also failed.

Fix: a fixed, anchored regex allowlist (`REVIEWER_SELF_SERVICE_WRITES`) for POST/PATCH only, limited to routes that write the caller's own session/UI state:

- `/api/v1/auth/session/(activity|presence)`, `/auth/sessions/(current|<uuid>)/end`, `/auth/sessions/end-others`, `/auth/mfa/(setup/start|setup/verify|recovery-codes/regenerate|disable|step-up)`
- `/api/v1/activity/navigation`
- `/api/v1/onboarding/<guideKey>/(progress|complete|dismiss|restart)`
- `/api/v1/(popups|announcements)/<uuid>/(view|dismiss|acknowledge|click)`
- `/api/v1/notifications/<uuid>/(acknowledge|archive)`

Still blocked (verified by tests and probe): evaluation ZIP, report generation, admin opportunity publish, admin announcement routes, DELETE on session routes, path-suffix tricks (`/progress/extra`, `/activity/../../admin/users`).

## Verified results (`probe-after3.json`, tests)

- Session activity 200, navigation 200, `POST /admin/field-training/opportunities/:id/publish` → 403 `REVIEWER_READ_ONLY`.
- ZIP 403, generate 403, `/users` 403.
- Unassigned same-university student report → 403.
- Reviewer without university → `401 PORTAL_REQUIRED` at login.
- Same-browser switch A1 → logout → B: token removed, 0/15 samples with A data (`screenshots/account-switch/`).

## Owner decision (not changed)

`certificates.service.js#cohortIdsVisibleTo` has no reviewer branch, so `/reviewer/certificates` is always empty. Making it non-empty would require a new data-visibility rule, which the brief forbids introducing to surface data (O-01).
