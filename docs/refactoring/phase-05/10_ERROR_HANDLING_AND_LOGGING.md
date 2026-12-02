# Error handling and logging

- `ApiError` + Express error middleware preserved.
- Evaluation `remapSchemaMismatch` moved to helpers without behavior change.
- No stack traces exposed to clients by design (unchanged).
- Isolation harness never logs secrets or Neon URLs from production `.env` (dotenv skipped).

No broad logging reduction this phase (avoid gaming metrics).