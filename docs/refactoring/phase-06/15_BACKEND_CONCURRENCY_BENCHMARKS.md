# Backend concurrency benchmarks (isolated synthetic)

See `manifests/backend-isolated-concurrency.json`.

| Concurrency | RPS | P50 ms | P95 ms | Errors |
|------------:|----:|-------:|-------:|-------:|
| 1 | ~528 | 0.73 | 4.21 | 0 |
| 10 | ~2278 | 2.97 | 6.73 | 0 |
| 25 | ~4749 | 4.67 | 8.33 | 0 |
| 50 | ~6447 | 7.00 | 9.86 | 0 |

Not production capacity.
