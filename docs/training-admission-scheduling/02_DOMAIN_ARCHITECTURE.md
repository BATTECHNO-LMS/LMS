# 02 — Domain Architecture

## Position in platform

```
Public Apply → Admission Application → Review → Pre-accept
  → Schedule propose/reserve → Applicant confirm → ENROLLED
  → Existing FT opportunity enrollment OR institution training enrollment
  → Attendance / tasks / assessments / completion letters (existing)
```

Admission is the **operational layer before** enrollment. Canonical achievement counts remain enrollment/completion based, not SUBMITTED applications.

## Educational categories

| Code | Audience | Directory | Downstream |
|------|----------|-----------|------------|
| `UNIVERSITY_FT` | University students | Journey/universities taxonomy + optional tenant link | Field Training |
| `BTEC_IT` | School students | Schools directory (`organizations` INSTITUTION or `admission_schools`) | Institution training / BTEC groups |
| `BTEC_BUSINESS` | School students | Same | Same |
| `OTHER` | Admin-enabled | Campaign-defined | Campaign pathways |

## Status machine (admission application)

`SUBMITTED → UNDER_REVIEW → INFORMATION_REQUIRED|PRE_ACCEPTED|REJECTED|WITHDRAWN`  
`PRE_ACCEPTED → WAITING_FOR_SCHEDULE|WAITLISTED`  
`WAITING_FOR_SCHEDULE → SCHEDULE_PROPOSED → AWAITING_CONFIRMATION → CONFIRMED → ENROLLED`  
`ENROLLED → IN_TRAINING → COMPLETED`  
Terminal: `REJECTED`, `WITHDRAWN`, `CANCELLED`

Invalid transitions rejected server-side; history rows record actor/reason.

## Scheduling

Deterministic constraint engine (no external AI): hard constraints first, soft preferences for ranking, preview → admin commit. Seat reservations expire and release capacity transactionally.
