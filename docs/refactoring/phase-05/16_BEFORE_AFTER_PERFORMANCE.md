# Before / after performance

| Metric | Before | After | Difference | Evidence |
|--------|--------|-------|------------|----------|
| ExcelJS at boot | YES (eager in excel modules) | NO | Deferred | boot probe |
| Puppeteer at boot | NO (already lazy) | NO | — | boot probe |
| ExcelJS first use | N/A (paid at boot) | ~330 ms | Cost shifted to first export | baseline JSON |
| ExcelJS repeat | N/A | ~0.1 ms | Cached | baseline JSON |
| App require (isolated cold) | NOT_MEASURED pre-harness | ~5850 ms | Baseline established | baseline JSON |
| Startup RSS | NOT_MEASURED | ~125 MB | Baseline | baseline JSON |
| Startup heap | NOT_MEASURED | ~58 MB | Baseline | baseline JSON |
| Event loop delay | NOT_MEASURED | NOT_MEASURED | — | — |
| Request P95 (mock) | NOT_MEASURED | NOT_MEASURED | — | — |
| Throughput | NOT_MEASURED | NOT_MEASURED | — | — |
| Eval service size | ~144 KB | ~136 KB | −8 KB helpers extract | fs |

**Confirmed improvement:** ExcelJS no longer loads during ordinary app boot / auth-dashboard module graph.