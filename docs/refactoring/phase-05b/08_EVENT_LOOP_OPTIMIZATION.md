# Event loop optimization

Measured (isolated): event loop sample p50 ~0.032 ms, p95 ~0.101 ms (setImmediate sample).

No new worker threads. Excel deferred at boot preserved.

Synthetic request P95 at concurrency 50: ~129.63 ms (local mock HTTP).
