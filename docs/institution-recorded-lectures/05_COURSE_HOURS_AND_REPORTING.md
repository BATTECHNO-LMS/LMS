# 05 — Course hours and reporting

## Policy

Institution Training Course hours remain the existing session/attendance calculation.

Recorded lectures contribute visibility and, when linked, attendance recognition. They do not change the Field Training 20/20/40/20 formula onto institution courses.

The backend distinguishes:

- total available video duration
- actual unique watched duration
- recognized training hours from completed/attended sessions
- remaining required hours

Importing lectures does not increase `hoursCompleted`.

## Canonical calculations

`getEnrollmentLectureSummary` is the shared lecture summary used by:

- trainee course detail `progress.recordedLectures`
- individual report snapshot

Hours remaining is `required_hours - hoursCompleted`, floored at 0, and does not treat video duration as earned time.

## Local E2E evidence

Course required hours: 2. Linked session hours: 2.

Before watching:

- `hoursCompleted=0`
- `hoursRemaining=2`
- lecture count 0

After import but the recorded before-watch snapshot still showed 0 hours. After linked lecture completion and attendance `present`:

- `hoursCompleted=2` from the session, not from 19s + 969s + 1158s of video
- lecture summary: 1/3 completed (33.33%), watched 19s, available 2146s
- note: recognized hours come from session attendance only

## Reports

Updated:

- `trainingReportBuilders.service.js` snapshot includes `recordedLectures`
- `trainingReport.template.js` PDF section
- `trainingReportExcel.service.js` Excel section
- trainee progress tab
- `IndividualReportView.jsx`

Individual report generation in local E2E returned **201**.

## Monitoring

Program summary KPIs:

- lecture count
- total available duration
- trainees started
- trainees with zero progress

Per-lecture roster includes every eligible enrollment, including never-opened lectures, with completion, attendance, and recognized present-like status.
