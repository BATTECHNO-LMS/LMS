# 04 — Video progress and attendance

## Tracking model

Institution watch state is stored in:

- `training_recorded_lecture_progress` unique on `(lecture_id, enrollment_id)`
- `training_recorded_lecture_watch_segments`

The engine reuses Field Training interval math and constants:

- duration, current position, unique watched seconds, total playback seconds, and completion are distinct
- only `PLAYING` heartbeats add coverage
- overlapping segments merge; repeated playback does not double-count unique coverage
- default completion threshold: **90% unique watched coverage**
- seeking to the end or sending `ENDED` does not complete a lecture

Backend calculations are authoritative. Client completion flags are ignored.

## Local E2E evidence

On lecture `Me at the zoo` (19s):

- Seek to second 18: `uniqueWatchedSeconds=0`, `completedAt=null`
- Sequential playing heartbeats covering 0–19: `uniqueWatchedSeconds=19`, `progressPercentage=100`, completed
- Resume endpoint returned `lastPositionSeconds=19`

## Attendance

Institution policy is implemented in `trainingRecordedLectures.attendanceFromCompletion.service.js`:

- attendance is considered only when the lecture is linked to a session
- if completion succeeds and no present-like record exists, attendance is marked `present`
- existing `present`, `late`, or `excused` records are not overwritten
- `COMPLETED` enrollments are not changed
- updates are idempotent on `(session_id, enrollment_id)`

Local E2E: after linked lecture completion, attendance status was `present`.

## Technical limitations of YouTube verification

YouTube embeds do not give EPROJECTO a downloaded media file or a guaranteed proof of human attention.

The system verifies:

- authenticated enrolled trainee
- server-issued watch session
- monotonic heartbeat sequence
- plausible playback ranges
- unique timeline coverage

It cannot prove:

- the trainee was looking at the screen
- audio was audible
- the embed was not obscured
- another person watched on the trainee account

Embedding can also fail when YouTube marks a video non-embeddable. In that case the player shows the unavailable state and offers Watch on YouTube; no video file is downloaded or redistributed.

## Hours distinction

Completing a lecture does not add the video duration to earned training hours. Hours remain session-based. See document 05.
