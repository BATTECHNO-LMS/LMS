# AI Grading and Prompt Injection Tests

- **Verified via**: `backend/tests/fieldTraining.aiEvaluation.unit.test.js` and `backend/tests/fieldTraining.aiEvaluation.integration.test.js` (PASS).
- **Controls verified**:
  - AI evaluations run via durable jobs (`field_training_ai_evaluation_jobs`) with duplicate-job prevention and safe retries.
  - Proposed AI evaluations remain unofficial; official `manual_score` is written only by authorized human review/publication.
  - Submitted text/code is treated as untrusted input; structured output and score bounds are validated server-side.
  - Attempt history is preserved across resubmissions without overwriting prior attempts.
- **Limitation**: Live paid external AI provider was not activated (no owner authorization); local verification used the simulated provider.
