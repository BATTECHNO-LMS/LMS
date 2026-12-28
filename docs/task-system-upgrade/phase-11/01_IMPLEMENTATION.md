# Phase 11 — Submission authenticity, AI usage transparency, and academic integrity

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

Phase 01–10 engines were re-verified before this phase. Official Field Training scoring remains Attendance 20 / POST 20 / Tasks 40 / Professional Behavior 20. PRE stays diagnostic.

## AI usage declaration

Instructors can configure whether a task requires a declaration of:

- AI tools used
- Purpose of use
- Sections assisted by AI
- Verification performed
- The student's own contribution

Declarations are stored separately from the submission and are visible to authorized academic staff. Students can save their own declaration. Other students cannot write or read another student's declaration through the student routes.

Declared AI use is never an automatic penalty. Assignment policy may allow, restrict, or prohibit assistance, and any consequence still requires human review.

## Similarity assessment

Similarity analysis runs locally against other submissions on the same task. Private student submissions are not sent to an external similarity service.

Before scoring, the engine excludes:

- Shared starter code
- Approved templates
- Assignment instructions
- Reference material
- Common programming patterns

Team submissions are marked as team context. Similarity percentages are review indicators, not proof of misconduct.

## Evidence and technical verification

Students can attach development history, source references, implementation explanations, design decisions, screenshot names, and repository revision information.

Instructors can prepare questions from the submitted work, review generated drafts before use, and record oral examination or live demonstration results. Generated questions are stripped of confidential model-answer text.

## Review workflow

Supported statuses:

- Flagged for review
- Under review
- Student clarification requested
- Reviewed with no issue
- Confirmed issue following approved human review
- Closed
- Reopened where authorized

Each case stores evidence, reasons, reviewer identity, timestamps, student responses, and an event history.

Confirmed issues require an allowed status transition, a written reason, and an explicit human-review flag. No workflow action changes `manual_score` or `review_status`.

## Official policy preserved

This phase does not automatically fail students, alter grades, or impose restrictions from AI-detection scores, similarity percentages, or repository activity. Passing thresholds, completion, certificate policy, result publication, and human-review requirements remain unchanged.
