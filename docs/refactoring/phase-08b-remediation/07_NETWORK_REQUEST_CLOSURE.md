# 07 — Network request closure (P8A-NET-001)

## Observation window equivalence

Phase 6 soft ceilings (12/14) counted static critical inventory. Phase 8A medians (27/19/28) counted all `/api` calls during ~3–5s navigation with instant mock APIs. They are **not equivalent windows**.

## Phase 8B-R laboratory remasure

Student dashboard (mock API, CLS harness, 5 samples): **median API count = 29** (`manifests/cls-remeasure.json`). No uncontrolled retry storms observed in unit network suite.

## Remediation stance

- Legitimate auth/session/notifications/dashboard freshness requests preserved
- No request removed solely to hit arbitrary budgets
- Proposed justified first-30s student budget remains ≤40 (met by 29 in this lab window)
- Initial soft ceiling of 12 is not an equivalent metric and is **not** used as a fail criterion without inventory

**P8A-NET-001: PARTIALLY JUSTIFIED / OPEN** — measured inventory supports revised budget narrative; not closed as “fixed to 12.”
