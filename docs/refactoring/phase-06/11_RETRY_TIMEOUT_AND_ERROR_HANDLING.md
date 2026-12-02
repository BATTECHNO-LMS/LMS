# Retry, timeout, error handling

| Layer | Behavior |
|-------|----------|
| apiClient | 30s timeout; 1× safe GET retry on 502/503/504/network |
| QueryClient | no retry 4xx (except none); no retry 502–504; ≤1 for no-status transport |
| Mutations | retry 0 |

apiHelpers still distinguish network vs 5xx vs requestId for UX.
