# Route request matrix

| Route | Before (est.) | After (est.) | Dupes | Payload | Critical chain | Result |
|-------|---------------|--------------|-------|---------|----------------|--------|
| Homepage landing-stats | 1 shared | 1 shared | 0 | side-effect GET | single | PASS |
| Student dashboard shell | ~8 | ~8 | 0 | — | parallel hosts | PARTIAL (no HAR) |
| Admin dashboard shell | ~7 | ~7 | 0 | — | parallel hosts | PARTIAL |
| Analytics command center | overview+filters+live+SSE | same; poll off on SSE | 0 SSE | — | SSE preferred | PASS static |
| Student FT detail | role tabs lazy (P2) | unchanged | — | — | — | preserved |

Cold vs warm browser: NOT_MEASURED.
