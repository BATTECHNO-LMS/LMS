# 04 — Module-level analysis

## Top entry contributors (root cause before Phase 4)

1. Eager i18n JSON for all namespaces — especially `fieldTraining.json` (~100 KB × ar/en)
2. Application source + shared UI in entry
3. Forced lucide shared chunk (~63 KB) via manualChunks + any layout icon import
4. i18next/react-i18next runtime (~49 KB chunk)
5. react-vendor, tanstack-query, react-router preloads

## After Phase 4

Locale JSON for FT/analytics/etc. emit as separate async chunks (`fieldTraining-*.js` ~61–64 KB each language). Lucide no longer a dedicated initial preload.
