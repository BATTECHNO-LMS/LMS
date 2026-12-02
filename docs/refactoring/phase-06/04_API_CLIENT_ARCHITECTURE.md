# API client architecture

| Client | Role | Auth | Timeout | Retry | Cancel | Cache |
|--------|------|------|---------|-------|--------|-------|
| `services/apiClient.js` (axios) | Canonical REST | Bearer | 30s | 1× safe GET 502–504/network | AbortSignal via axios | Via TanStack |
| EventSource (sseManager) | Analytics live | cookie/token URL | n/a | backoff reconnect | close on cleanup | local state |
| Landing stats promise | Public side-effect GET | none | apiClient | none special | mount cancel flag | module promise |

No second HTTP library introduced.
