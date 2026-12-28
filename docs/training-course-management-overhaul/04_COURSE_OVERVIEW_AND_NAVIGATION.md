# 04 — Course Overview and Navigation

## Header

Shows title, institution, status, dates when present, delivery mode, lead trainer, and cohort count. Actions: edit, reports, settings, publish when draft, archive, restore when archived.

## Navigation

Grouped secondary tabs, URL `?tab=`, browser history via `setSearchParams`. Unknown tabs fall back to overview. Mobile uses a compact selector.

## Overview dashboard

Metrics come from `GET /programs/:id/management-overview` with explicit definitions. Health items are computed from actual records: missing trainer, sessions without attendance, pending corrections, incomplete dates, missing delivery mode, pending completion.

Recent activity is loaded from the existing audit log. Historical events that were never recorded are not fabricated.

Screenshots: `screenshots/before/admin-course-overview.png`, `screenshots/after/admin-course-overview.png`.
