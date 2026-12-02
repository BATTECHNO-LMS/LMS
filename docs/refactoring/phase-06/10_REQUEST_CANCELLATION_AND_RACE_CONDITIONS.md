# Request cancellation and races

- Axios supports `signal` / AbortController.
- TanStack cancels on key change / unmount for queries.
- Login clears cache before hydrate (prevents late prior-user responses).
- Org switch clears cache.
- Notification unread optimistic update cancels in-flight unread query first.
- Full interactive stale-search race suite: PARTIAL (static guarantees + auth clear).
