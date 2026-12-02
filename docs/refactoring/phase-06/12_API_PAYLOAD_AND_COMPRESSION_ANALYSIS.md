# Payload and compression

- No API response shape changes.
- Pagination contracts preserved; no over-fetch rewrites requiring new endpoints.
- Express/Nginx compression: static review only; production Nginx edits deferred to Phase 9.
- Synthetic concurrency responses ~small JSON only.
