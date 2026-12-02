# 05 — Entry JS optimization

| Change | Effect |
|--------|--------|
| Boot-only i18n resources | Entry **543 → 268 KB** Vite |
| Lucide manualChunks removed | Lucide dropped from modulepreload list |
| xlsx dynamic import | Not in analytics route graph until Power BI export |

Rollback: `rollback-snapshot/i18n.config.js`, `vite.config.js`
