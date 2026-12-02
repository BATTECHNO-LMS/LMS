# Before / after performance

| Metric | Before (Phase 5/6) | After (5B) | Diff |
|--------|--------------------|------------|------|
| App require (isolated) | ~5850 ms cold / ~3505 later | ~2434 ms | improved (machine variance) |
| Startup RSS | ~125 MB | ~178 MB after excel workload | see note |
| Event loop p95 | NOT_MEASURED → | ~0.101 ms sample | measured |
| Request P95 @50 | ~9.9 ms (P6 tiny JSON) | ~129.63 ms (50-row JSON) | different payload |
| Throughput @50 | ~6447 rps (tiny) | ~735 rps (larger JSON) | different payload |
| Excel first-use | ~330 ms load | ~101 ms workbook gen (cached lib) | |
| Eval facade LOC | 3354 | 2218 | −1136 |
| FT service facade LOC | 1994 | 928 | −1066 |
| TP facade LOC | 2316 | 1700 | −616 |

Note: RSS after includes Excel workbook runs; boot-only RSS closer to prior ~125 MB class.
