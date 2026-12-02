# Cache and invalidation

| Category | staleTime |
|----------|-----------|
| Catalog | 15m |
| Dashboard | 90s |
| Notifications | 30s |
| Time-sensitive | 12s |
| Security | 15s |

Logout / login / org switch: `queryClient.clear()`. Optimistic notification unread with rollback.
