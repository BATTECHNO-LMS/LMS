# Auth and cache isolation

- `qc.clear()` on logout, expire, login, org switch.
- User-scoped query keys for CMS, notifications, onboarding, student summary.
- Missing tenant never implies global access (backend authoritative).
- Cross-account leakage tests: static PASS; interactive delayed-response race: NOT_MEASURED.
