# 12 — Transaction and concurrency

| Test | Result |
|------|--------|
| Controlled failure rolls back hours update | PASS (integration-core) |
| Unique email constraint | PASS |
| High concurrency load on disposable DB | **NOT load-tested** beyond unit/isolation benches |

Service extraction transaction boundaries not rewritten.
