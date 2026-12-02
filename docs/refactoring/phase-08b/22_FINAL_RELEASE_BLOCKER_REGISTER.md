# 22 — Final release blocker register

## Critical / High

| ID | Severity | Status | Notes |
|----|----------|--------|-------|
| P5-ISO | Critical | **Mitigated for local** | Disposable PG proven; production still N/A |
| SEC-AUTH | Critical | **PARTIAL** | Login/MFA enroll proven; OTP email sink incomplete |
| TENANT-E2E | Critical | **PARTIAL→advanced** | HTTP+Prisma denials pass; full matrix incomplete |
| MOBILE | High | **OPEN** | MOBILE_RUNTIME_NOT_TESTED |
| FT-LIFECYCLE | High | **OPEN** | Full workflow not completed |
| P8A-NET-001 | Med | **OPEN** | Justified partially |
| P8A-CLS-001 | Med | **FIX LANDED / remeasure pending** | Skeleton reservation |
| P8B-SCHEMA-001 | High | **FIXED** | enum @@map |
| DOCKER-HOST | Med | Environment | Embedded PG substitute documented |
| UPGRADE-PATH | Med | **NOT_TESTED** | |

Confirmed unauthorized tenant data exposure: **none** in executed tests.
