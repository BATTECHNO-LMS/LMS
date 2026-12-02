# 03 — Initial import graph

```text
main.jsx
 ├─ i18n (boot namespaces only after Phase 4)
 ├─ app.scss (Phase 3 slimmed)
 └─ App → AppProviders
      ├─ QueryClient, Router, AuthProvider, Locale, Tenant
      └─ Router → lazy routes (not in boot)
```

## Classification highlights

| Import | Stage |
|--------|-------|
| react / react-dom / router / query / i18next core | REQUIRED_AT_BOOT |
| Boot i18n JSON (common, auth, nav, landing, …) | REQUIRED_AT_BOOT |
| fieldTraining / analytics / courses locales | REQUIRED_BY_ROUTE (lazy) |
| lucide icons in layouts | REQUIRED_AFTER_AUTH / route (now per-chunk) |
| recharts / framer-motion / xlsx | REQUIRED_BY_INTERACTION or route |
| SessionManager / StepUp | REQUIRED_AFTER_AUTH (Phase 2 lazy) |
