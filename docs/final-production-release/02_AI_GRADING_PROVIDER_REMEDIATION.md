# 02 — AI Grading Provider Remediation

## Simulated grading removed from production

`fieldTraining.aiEvaluation.provider.js` previously fell back to a simulated provider that fabricated scores and feedback. The simulated provider is now available only when all of the following hold:

- `NODE_ENV=test`
- an explicit isolation marker (`EPROJECTO_ISOLATED_TEST=1` or `BATTECHNO_TEST_DB_URL_APPLIED=true`)
- a loopback database

Outside that environment, requesting `FT_AI_EVAL_PROVIDER=mock` disables evaluation. Stored simulated jobs and proposals are hidden from administrators and students. GitHub fixtures are also limited to isolated tests.

## Grading modes

| Mode | Behavior |
|---|---|
| MANUAL | Unchanged. Assisted evaluation requests are rejected with `MANUAL_GRADING_ONLY`. |
| AI | Uses the configured real provider. Without one, evaluation is refused with `AI_PROVIDER_UNAVAILABLE` and no job is queued. |
| HYBRID | Uses the real provider and human review. If the task has a code-assessment configuration, verified automated results are required or the job fails with `HYBRID_COMPONENT_UNAVAILABLE`. |
| AUTOMATED | Unavailable outside isolated tests because no hardened execution worker exists. Student code is never executed. Client-supplied scores are ignored. |
| LIVE | Uses the student's submitted attempt on the linked assessment, normalized to the task grade scale. No AI provider is called. |

Selecting an unavailable HYBRID or AUTOMATED mode is rejected server-side with `GRADING_MODE_UNAVAILABLE`. Existing modes are not rewritten. The legacy AI mode remains accepted by the API for compatibility, and the interface disables it when unavailable.

When AI is unavailable, students can still submit AI-mode tasks. No AI fields are stored, and the page explains the situation in Arabic and English.

## Real provider certification

The existing production provider is Gemini (`gemini-3.1-flash-lite`). No new paid service was activated. Synthetic submissions were evaluated on an isolated local database.

| Case | Result |
|---|---|
| Strong answer, 20-point rubric | 20/20 with evidence quoted from the submission |
| Weak answer | 1.2/20 with evidence quoted from the submission |
| Prompt-injection attempt | 0/20 and injection detected |
| Task without rubric | Completed with a validated score |

The official score was not changed. Every proposal is stored with `official=false` and `review_required=true`.

| Requirement | Implementation |
|---|---|
| Task instructions | Prompt includes the description, instruction-file text, and evaluation guidance. |
| Rubric version | The task's linked rubric version snapshot is used and recorded in usage data. |
| Model answer | Approved reference materials are included. |
| Submission contents | Live evaluation extracts text from stored files on the server and ignores client-supplied extraction text. |
| Criterion scores | Each criterion score is validated against its range. |
| Score validation | The total is recomputed from criterion scores. Malformed output fails with `MALFORMED_RESPONSE`. |
| Provider failure | 60-second timeout. Failures require human review. |
| Retry | Transient live failures retry with exponential backoff from 30 seconds up to 10 minutes. |
| Duplicate jobs | Unique idempotency key per submission, attempt, and kind. |
| Prompt injection | Untrusted text is delimited, delimiters are neutralized, and injection patterns are flagged. |
| Usage and cost | Provider, model, duration, and tokens are recorded. `GET /api/v1/admin/field-training/evaluation-usage/summary` is limited to super admins. |

Configuration:

- `FT_AI_EVAL_PROVIDER=disabled` or `FT_AI_EVAL_ALLOW_LIVE_PROVIDER=false` turns AI evaluation off.
- `FT_AI_EVAL_DAILY_LIMIT` caps live evaluations per 24 hours (default 500).
- `FT_AI_EVAL_INPUT_USD_PER_MTOK` and `FT_AI_EVAL_OUTPUT_USD_PER_MTOK` enable cost estimates.

## Availability

All 26 production Field Training tasks currently use MANUAL. AI evaluation becomes available after deployment only for tasks that an administrator or instructor explicitly assigns to AI or HYBRID.

## Tests

`releaseSafety.unit.test.js` and `fieldTraining.evaluationWorker.integration.test.js` cover provider selection, modified requests that try to invoke disabled providers, validation, and retries.
