# Phase 01 test evidence

Environment: local PostgreSQL only. Test writes used `lms_v1_spec_tasks_it`. Browser/API checks used `lms_v1_spec_tasks`.

## Automated

- Assignment unit tests: 12/12
- Integration tests: 2/2
- Focused progress and Tafila qualification suites remained green in the same run as the earlier unit pass, except the new zero-denominator assertion which now passes after the fixed-policy test input was corrected.

## Acceptance coverage

| Case | Evidence |
|---|---|
| Four specializations | Cyber, AI, CS, and IT students on the local opportunity |
| Two universities | University B AI student receives AI mandatory and cyber optional only through the approved group mapping |
| Common task | Common CV Task mandatory for mapped students |
| Mandatory / optional / hidden | Cyber mandatory lab; AI optional lab; CS and late CS see only CV and workshop |
| Individual override | Integration override changes cyber requirement and requires a reason |
| New enrollment | `spec.late.cs@local.test` enrolled after tasks existed and received current CS rules |
| Unmapped student | Admin preview lists the student; student API returns `ADMIN_REVIEW_REQUIRED` and fail-closed mandatory tasks |
| Historical records | Integration keeps an existing submission after a later assignment change |
| Scoring consistency | CS report progress `1 من 1`, official task points `40 / 40` |
| Zero denominator | Unit test: no 40/40 award and `NO_APPLICABLE_MANDATORY_TASKS` |
| Cross-tenant denial | Other-university admin cannot create a task on university A opportunity |
| Published change confirmation | Unconfirmed published update returns 409 |
| Mobile | CS student tasks at 390×844 still showed only CV and workshop, progress `1 من 1` |

## Browser

Admin opened the assignment matrix, selected specializations from both universities, previewed 6 enrolled / 2 mandatory / 4 not applicable / 1 unresolved. CS student portal hid cyber and AI tasks. Admin CS report listed Common CV Task and Optional Workshop only.
