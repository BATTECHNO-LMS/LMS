# Remaining backend technical debt

1. Further split of mega-services (`trainingPrograms`, `fieldTraining`, `workflow`) with per-method characterization.
2. Auth service modularization only with security characterization + rate-limit/MFA fixtures.
3. Sync FS hot-path audit and async replacement where proven safe.
4. Document concurrency limits for PDF (without new queue infra).
5. Automated circular dependency CI.
6. Real DB integration suite on isolated local Postgres (never Neon prod).
7. Full mock request P50/P95/P99 matrix at concurrency 10–50.
8. Completion-letter Arabic PDF glyph/bidi flake.