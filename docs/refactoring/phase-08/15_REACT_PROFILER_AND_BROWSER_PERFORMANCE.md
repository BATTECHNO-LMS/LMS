# 15 — React Profiler and browser performance (Phase 8A)

**Method:** Production Vite build + `vite preview` on `127.0.0.1` + Puppeteer Chrome.  
**API:** Synthetic mock only (production hosts aborted).  
**Disclaimer:** Laboratory metrics. **Not field-measured INP.** Mock latency ≠ production API latency.

## Aggregates (n=5 per route, viewport 1440×900, locale `ar`)

Source: `manifests/browser-lcp-remeasure.json`

| Route | Median LCP (ms) | LCP min–max | Median FCP (ms) | Median CLS | Median wall (ms) | Median API reqs | Median transferSize (bytes) | Median DOM nodes | Median long-task (ms) |
|-------|-----------------|-------------|-----------------|------------|------------------|-----------------|-----------------------------|------------------|------------------------|
| public_home | **1060** | 1000–2476 | 172 | 0.0049 | 4519 | 2 | 5700 | 726 | 52 |
| student_dashboard | **928** | 904–1112 | 148 | **0.209** | 4992 | **27** | 29100 | 458 | 0 |
| admin_dashboard | **868** | 852–1108 | 152 | 0.00006 | 4816 | **19** | 22800 | 313 | 0 |
| student_ft | **912** | 880–996 | 156 | 0.021 | 4960 | **28** | 30000 | 226 | 0 |

Earlier matrix (`browser-performance.json`, 108 samples): CLS 0 on first pass (observer not pre-registered); FCP public cold **904 ms**, warm **~100–140 ms**; outage probe 502/503/504 returned expected statuses while admin dashboard body remained present.

## React commit / render

`performance.getEntriesByType('measure')` filtered for react/commit/render returned **0** named measures in production build (React Profiler DevTools hook not injected).  
**React commit counts / render duration: NOT_INSTRUMENTED** in production bundle (requires `__REACT_DEVTOOLS_GLOBAL_HOOK__` or custom instrumentation). Dom/long-task proxies reported above.

## Network (first ~3–5 s after navigation, mock)

| Surface | Measured API requests | Phase 6 soft ceiling | Verdict |
|---------|----------------------|----------------------|---------|
| Student dashboard | 27 | 12 initial / 40 first-30s | Exceeds initial ceiling (P8A-NET-001) |
| Admin dashboard | 19 | 14 initial / 50 first-30s | Exceeds initial ceiling |
| Student FT detail | 28 | — | Documented |

HAR-like sanitized traces: `har/*_1440.json`, `har/*_375.json` (28 files).  
**Do not claim** mock recovery proves production upstream 502/503/504 handling is fixed beyond client behavior observed locally.

## Screenshots / visual

92 PNGs under `screenshots/` covering routes × `{ar,en}` × `{375,430,768,1024,1440,1920}`.  
This is **current visual validation**, not reproduction of a pre-Phase-0 visual baseline.
