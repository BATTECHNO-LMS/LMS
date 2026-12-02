# Phase 6 proposal — Network & API optimization (DO NOT EXECUTE)

## Focus areas

- Duplicate frontend requests / waterfalls
- TanStack Query defaults, staleTime, invalidation
- Polling vs SSE / EventSource lifecycle duplication
- Retry / cancellation / timeouts
- Payload size & compression
- Pagination consistency
- 502/503/504 resilience
- Dashboard request orchestration

## Out of scope for Phase 6 kickoff

- Database query / index tuning (separate track)
- Microservices
- Breaking API versioning

## Prerequisites

Phase 5 isolation harness retained for any backend-adjacent contract tests.