# SSE connection lifecycle

`connectManagedEventSource`:

- One connection per mount
- Close before custom reconnect (no dual native loop)
- Visibility pause
- Exponential backoff capped at 30s
- Cleanup on unmount / filter change

Polling fallback when `liveStatus !== 'sse'`.
