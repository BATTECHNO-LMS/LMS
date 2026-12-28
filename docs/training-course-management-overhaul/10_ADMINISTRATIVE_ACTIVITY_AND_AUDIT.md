# 10 — Administrative Activity and Audit

New course activity tab reads `audit_logs` scoped to the program and related entity IDs. Filters: search, action, date range. Pagination is server-side.

New actions registered: session create/cancel, cohort create/update/archive/restore, enrollment transfer, bulk enrollment, attendance correction.

Trainees receive 403 on the activity endpoint. Events omit passwords, tokens, and model answers. Missing historical events are not invented.

Verified locally: activity total 18 after management operations; trainee activity request 403.
