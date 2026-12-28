# 07 — Complete Course Management Certification

The institution course management overhaul from pull request #10 is included in this release.

## Surfaces

| Portal | Routes and sections |
|---|---|
| Admin | `/admin/training-courses`, create, edit, lecture player, and 16 course sections: overview, cohorts, trainers, trainees, sessions, attendance, recorded lectures, materials, tasks, PRE, POST, final evaluation, progress and hours, completion and reports, activity history, settings. |
| Trainer | Dashboard, profile, courses, course edit, lecture player, and 13 sections: overview, trainees, sessions, attendance, lectures, materials, tasks, assessments, progress, evaluation, finalization, certificates, settings. Shared notifications, user guide, and security pages. |
| Trainee | Dashboard, profile, courses, certificates, lecture player, and 10 sections: overview, sessions, lectures, materials, tasks, assessments, evaluation, progress, report, certificate. Shared notifications, user guide, and security pages. |

## Administrative actions

| Area | Actions |
|---|---|
| Course | Create, view, edit, publish, unpublish, open or close enrollment, archive. |
| Cohorts | Create, edit, archive, restore. |
| Trainers | Create trainer, assign, edit permissions and lead status, revoke, restore. |
| Trainees | Enroll, bulk enroll, import, view profile, transfer, cancel, restore. |
| Sessions | Create, edit, cancel, restore. |
| Attendance | Record, correct with a reason, mark all present. |
| Recorded lectures | Add, YouTube single-video and playlist import, edit, reorder, publish, hide, delete. |
| Materials | Add, edit, delete. |
| Tasks | Create, edit, publish, unpublish, grade, request revision, reopen. |
| Assessments | Configure and publish PRE and POST, grade attempts, compare results. |
| Final evaluation | Configure template, activation, and requirement; reopen assignments. |
| Completion | Recompute progress, approve completion, finalize, reopen, generate reports, issue certificates. |

Tasks are removed from trainees by unpublishing, which preserves existing submissions.

## Fixes in this release

- Management endpoints are restricted to course staff. Trainees can no longer list cohort enrollments.
- Overview metrics use seated participants and the course's own completion requirements.
- Activity history covers assessments, certificates, evaluations, reports, and deleted content, and can be filtered by record.
- Progress recomputation no longer reactivates withdrawn, rejected, or incomplete enrollments.
- Attendance changes recompute progress. Session restore validates dates and overlaps.
- Final evaluation can be configured per course.
- `/trainee/certificates` now lists the trainee's issued institutional certificates. It previously called the university certificate API and failed with 403.
- Trainer, trainee, course management, and admission interfaces render in English when English is selected, including the shared security page.

## Recorded lectures

Verified locally with the existing YouTube integration: single-video preview and import, playlist preview (13 found, 10 valid) and import, watch progress to 100%, automatic attendance for the linked session, and training hours increasing from 2 to 3.

## Verification

| Check | Result |
|---|---|
| Institution lifecycle script | 32/32 passed |
| `trainingCourseManagement.integration.test.js` | 8/8 passed |
| Browser mutation flow | 22/22 passed |
| Page sweep | 63 pages each in Arabic and English at 1366 px and 390 px. No horizontal overflow, page errors, or 5xx responses. |
| Additional sweep | Completed course across all 16 admin sections, three lecture players, and shared trainer and trainee pages. |

The 404 responses for reports that have not been generated and the 403 for a locked final evaluation are expected empty states.

## Limitations

- Generated report exports remain in Arabic.
- The shared security page is translated only inside the trainer and trainee portals.
