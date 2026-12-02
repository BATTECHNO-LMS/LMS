# Network failure simulation

| Scenario | Expected | Actual | Result |
|----------|----------|--------|--------|
| 502/503/504 GET | ≤1 apiClient retry; no QueryClient amplify | code enforced | PASS (static) |
| Mutation failure | no auto retry | retry:0 | PASS |
| SSE interrupt | poll fallback; single reconnect path | sseManager | PASS (static) |
| Logout in-flight | cache cleared | AuthContext | PASS (static) |
| Authenticated browser outage UX | no toast storm | NOT_MEASURED | PARTIAL |

No production 502 root cause claimed fixed.
