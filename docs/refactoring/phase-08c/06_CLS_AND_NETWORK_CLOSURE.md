# 06 — CLS and network closure (Gates F/G)

## P8A-CLS-001
| Metric | Value |
|--------|-------|
| Before (8B-R) | median **0.115** |
| After (8C) | median **0.00495** (n=5 desktop AR) |
| Target | ≤ 0.1 |
| Pass | **YES** |
| Evidence | `manifests/cls-remeasure.json` |

Fixes: align skeleton to **10 KPI** tiles; reserve profile/KPI/section heights; `contain: layout` on dashboard page. Variants EN LTR + mobile AR captured.

## P8A-NET-001
| Window | Count |
|--------|-------|
| Historical median cited | 29 |
| CLS lab mock API count | 27 |
| Real local API — route-ready | **11** |
| Real local API — first 30s | **11** |
| Duplicate flags (initial) | **none** |

Evidence: `manifests/network-dashboard.json`. Inventory classifies auth bootstrap, dashboard-summary/dependent FT, chrome (notifications/announcements/onboarding), session activity. No artificial suppression.

**Revised evidence-based student-dashboard initial budget: 14** (allows chrome + auth + summary + FT dependents with headroom).

**CLS: CLOSED. NET: CLOSED** with justified inventory (11 measured).
