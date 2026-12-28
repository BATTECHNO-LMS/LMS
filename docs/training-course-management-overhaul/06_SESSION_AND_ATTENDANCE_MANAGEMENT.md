# 06 — Session and Attendance Management

Sessions: list and calendar views, create/edit drawer, duplicate to the next day, mark complete, cancel. Server validates end after start and cohort overlap.

Times display with `Asia/Amman`. Existing stored session times were not rewritten.

Attendance: session selector, missing vs recorded status, individual updates, safe mark-all-present, attendance window code. Corrections of an existing record require a reason and write `TRAINING_ATTENDANCE_CORRECTED` with previous status.
