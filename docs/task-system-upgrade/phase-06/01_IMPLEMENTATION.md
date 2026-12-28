# Phase 06 — Intelligent grading, feedback, and resubmission management

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

Phase 01–05 engines were re-verified before this phase. Existing grading modes `AI`, `MANUAL`, and `NONE` remain. Assisted modes were added beside them.

## Grading modes

- Manual grading
- AI-assisted grading, reusing the existing AI service
- Automated test results from an authorized execution record
- Hybrid grading
- Live assessment

Official publication still uses the existing human review path. Proposed AI, automated, or live results never become official grades by themselves.

## AI-assisted evaluation

Assisted evaluation uses the attached rubric, assignment instructions, approved reference materials, and extracted submission evidence.

The server requires structured output with criterion scores, evidence, missing requirements, mistakes, improvements, a proposed total, and uncertainty. Scores are validated against the rubric.

Submitted documents, source code, and embedded instructions are treated as untrusted. Prompt-injection attempts are detected and ignored as grading overrides. Confidential reference material is never returned on student APIs.

If the provider fails or returns a malformed response, the job becomes failed and review-required. No grade is fabricated.

Local and test evaluation uses a simulated provider double. A live provider is used only when `FT_AI_EVAL_ALLOW_LIVE_PROVIDER=true` and an approved provider is already configured.

## Jobs

Durable jobs support pending, processing, completed, failed, retry, cancellation, idempotency, history, and usage records.

## Resubmission

Tasks can configure maximum attempts, unlimited attempts, resubmission deadlines, an optional passing threshold for display, grade selection policy, and grader-requested revisions.

Unconfigured tasks keep the existing resubmission default: replacement stays available until the submission is accepted. Earlier attempts are stored and are not overwritten.

## Student experience

Students see submitted, graded, passed, failed, revision requested, and completed states, plus official published results and resubmission availability.
