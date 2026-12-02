# Before / after network performance

| Metric | Before | After | Diff |
|--------|--------|-------|------|
| Student dashboard req (est.) | ~8 | ~8 | 0 count; isolation improved |
| Admin dashboard req (est.) | ~7 | ~7 | 0 count |
| 502 retry amplification | up to 3 | 1 | −2 |
| SSE dual reconnect risk | custom+native race possible | close-before-reconnect | fixed |
| Notif poll when hidden | possible | false | improved |
| Browser HAR route-ready | NOT_MEASURED | NOT_MEASURED | — |
| Backend synthetic P95 @50 | n/a | ~9.9 ms | baseline |
| Initial FE JS graph | ~547/167 | unchanged expected | — |
