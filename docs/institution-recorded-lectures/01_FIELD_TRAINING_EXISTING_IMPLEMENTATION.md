# 01 — Field Training recorded lectures: existing implementation

**Reference module:** Field Training Recorded Lectures  
**Inspection date:** 2026-12-26  
**Scope:** EPROJECTO V1 at `D:\LMS` only. `D:\LMS\eprojecto-v2` was not opened or modified.

This document records what the working Field Training source actually implements. Features mentioned in the parity brief were treated as claims until the source and tests confirmed them.

## Administration interface

Verified in:

- `frontend/src/pages/admin/fieldTraining/components/manage/ManageRecordedLecturesTab.jsx`
- `frontend/src/pages/admin/fieldTraining/components/manage/RecordedLecturesImportPanel.jsx`
- `frontend/src/pages/admin/fieldTraining/components/manage/RecordedLecturesSortableList.jsx`
- `frontend/src/pages/admin/fieldTraining/components/manage/RecordedLecturesSyncPanel.jsx`
- `frontend/src/pages/admin/fieldTraining/components/manage/ManageRecordedLectureProgressPanel.jsx`

The admin/instructor tab supports add, YouTube single import, YouTube playlist import, preview, publish/hide/restore draft, edit, drag reorder, playlist sync, and a per-lecture student progress roster.

## YouTube import

Verified backend:

- URL parsing and SSRF guards: `fieldTraining.recordedLectures.youtubeUrls.js`
- YouTube Data API v3 client: `fieldTraining.recordedLectures.youtubeClient.js`
- Playlist pagination: `playlistItems.list` continues until `nextPageToken` is exhausted
- Video metadata batches of 50 via `videos.list`
- ISO-8601 duration parsing to whole seconds
- Thumbnail selection prefers the highest available image
- Unlisted videos are importable; private/deleted/unavailable items are classified and not imported as broken records
- Duplicate identity is `(opportunity, provider, provider_video_id)`

The API key stays on the backend (`YOUTUBE_API_KEY`). Frontend sources do not contain the key.

## Player and watch tracking

Verified:

- Embedded YouTube player: `frontend/src/pages/student/fieldTraining/components/YouTubeRecordedLecturePlayer.jsx`
- Heartbeat / watch-session engine with unique interval coverage
- Completion threshold default **90% unique watched coverage**
- Seek, pause, buffering, and `ENDED` do not by themselves complete a lecture
- Last playback position is stored separately from unique watched seconds
- Heartbeat rate limiting middleware

## Attendance, hours, and scoring

Field Training recorded lectures can be linked to a session. Completion can update linked-session attendance under Field Training rules.

Field Training scoring (`20/20/40/20`) is a separate Field Training policy. It is not an Institution Training Course rule.

## Monitoring

The Field Training roster includes:

- all eligible students, including zero progress
- search, completion/attendance filters, sort, pagination
- progress bar, watch status, linked attendance, completed-at, last activity
- refresh and linked-session context

## Database

Verified Prisma models:

- `field_training_recorded_lectures`
- `field_training_recorded_lecture_progress`
- `field_training_recorded_lecture_watch_segments`

These tables remain Field Training-only. Institution lectures were not written into them.

## Authorization

Verified by existing unit tests:

- university admin can manage own opportunity lectures
- reviewer can read, not mutate
- students see published lectures only
- cross-university and institution roles are denied Field Training lecture management

## What was reused for institution courses

Reused without creating a second YouTube integration:

- URL parsers
- YouTube client and metadata normalization
- duration / interval / 90% completion engine
- heartbeat constants and rate limiter
- Field Training player, CSS, and `fieldTraining` i18n namespace
- progress-panel visual structure

Institution-specific policy remains in institution services: session-based hours, `present|late|excused` attendance, and course enrollment isolation.
