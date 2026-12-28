# Phase 03 — Multi-type assignments and flexible submission engine

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

Existing `field_training_tasks`, `field_training_task_templates`, and `field_training_task_submissions` were extended. No parallel assessment or question engine was introduced.

## Phase 01 and 02 dependencies

Phase 01 assignment modes and Phase 02 library snapshots remain in force. Their unit tests were re-run and passed before and after this phase.

## Assignment types

Administrators can configure:

- `DOCUMENT_ASSIGNMENT`
- `PROGRAMMING_ASSIGNMENT`
- `PRACTICAL_LAB`
- `RESEARCH_ASSIGNMENT`
- `DESIGN_ASSIGNMENT`
- `VIDEO_ASSIGNMENT`
- `ONLINE_QUIZ`
- `CASE_STUDY`
- `TEAM_ASSIGNMENT`
- `TECHNICAL_INTERVIEW`
- `FINAL_PROJECT`

Legacy tasks keep a null `task_type` and continue to accept a file, project URL, or written notes.

`ONLINE_QUIZ` reuses existing field-training assessments through `linked_assessment_id`. The student must complete the linked assessment attempt before the task can be submitted. No new quiz builder was created.

`TEAM_ASSIGNMENT` and automated code testing are labeled incomplete. Team collaboration and automated test execution are not presented as available.

## Flexible submission configuration

Each typed task stores `submission_config` with mandatory or optional fields for PDF, Word, ZIP, source files, images, GitHub links, Figma links, video links or uploads, website URLs, written answers, structured technical responses, and supporting attachments.

The server validates required fields, permitted formats, file size, URL schemes, and archive contents. Frontend checks are supplementary.

URL values must use `http` or `https`. GitHub, Figma, and approved video hosts are checked. The backend does not fetch arbitrary submitted URLs.

## Student experience

The student task panel renders the published configuration. It supports draft saving, upload progress, local file checks, preview, confirmation, receipts, recovered uploaded file IDs, and the existing resubmission path when work is returned.

Duplicate retries reuse an idempotency key. Accepted submissions cannot be overwritten.

Draft rows use `is_draft` because the existing review-status enum has no draft value. Drafts do not count as submitted work.

## Grading experience

The existing review modal now shows receipt, files, written answers, structured responses, and submitted links. Downloads remain authenticated and private by default.

## Compatibility

Existing attachment IDs, submissions, grades, and API contracts remain. Library apply copies `task_type` and `submission_config` onto the opportunity task snapshot.
