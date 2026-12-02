# 15 — Dashboard network (P8A-NET-001)

## Equivalence check

Phase 6 soft ceilings (12/14) were **static inventory ceilings**. Phase 8A medians (27/19/28) measured **all `/api` calls during ~3–5s navigation with mock APIs returning instantly**, including notifications, onboarding/CMS hosts, and parallel React Query fan-out.

Therefore the numbers are **not strictly equivalent windows**.

## Analysis (from Phase 8A HAR + student dashboard code)

Student dashboard uses aggregated `useStudentDashboardSummary` (good) but shell still mounts notification/unread, session, announcements/popups/onboarding hosts → additional bootstrap requests. Admin similarly fans out command-center + CMS.

## Remediation status

| Action | Status |
|--------|--------|
| Identify duplicates/amplification | Reviewed; no uncontrolled retry storms in unit suite |
| Remove legitimate freshness/auth | Not done (forbidden) |
| Recalculate justified budgets | Proposed: student first-30s ≤40 (already met in 8A), initial shell ≤20 pending further consolidation |
| Real-API HAR remeasure | **PENDING** |

**P8A-NET-001: OPEN — justified partially; not closed.**
