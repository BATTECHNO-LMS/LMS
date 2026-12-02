# Caching proposal (Phase 9 deploy)

Vite hashed assets: immutable long cache.

public/partners + favicons: short/medium cache (non-hashed).

Never cache private uploads. Do not edit live Nginx in this phase.
