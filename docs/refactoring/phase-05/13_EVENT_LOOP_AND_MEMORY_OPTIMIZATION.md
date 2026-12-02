# Event loop and memory

| Metric | Isolated after |
|--------|---------------:|
| Startup RSS | ~125 MB |
| Heap used | ~58 MB |
| ExcelJS deferred from boot | YES |
| Confirmed new leak | NONE observed |

Full event-loop delay histograms / concurrency 25–50: **NOT_MEASURED** (local machine; not required for PARTIAL acceptance of isolation + deferral).

Synchronous FS hot-path sweep: no Phase 5 mass replacement; remaining debt documented.