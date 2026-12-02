# 13 — Before / after performance

Vite reporter (same method as Phase 0/1/2):

| Metric | Before | After | Δ |
|--------|--------|-------|---|
| Global CSS raw | 432.94 | **225.52** | **−207.42** |
| Global CSS gzip | 67.62 | **36.80** | **−30.82** |
| FT feature CSS | (in global) | 194.54 / 30.29 | isolated |
| Analytics CSS | (in global) | 19.26 / 4.38 | isolated |
| Assessment builder CSS | (in global) | 19.13 / 4.42 | isolated |
| Home extra CSS | 70.14 | 70.14 | 0 |
| Initial CSS (HTML stylesheet only) | ~433 | **~226** | large |
| Initial JS graph | ~866 / ~270 | ~866 / ~270 | ≈0 |
| Production build | ~14–23s warm | 23.5s | not comparable |

FS measure script: Initial CSS **220.24 / 35.94 KiB**.

| Route CSS story | Before | After |
|-----------------|--------|-------|
| Home initial CSS | global 433 (+home 70) | **global 226** (+home 70) |
| Admin Users | 433 | **226** |
| Admin FT manage | 433 | 226 + **195 FT** |
| Student any | 433 | 226 + **195 FT** |
| Analytics | 433 | 226 + **19 analytics** |

Style recalc / layout / paint / HMR: **NOT_MEASURED**.
