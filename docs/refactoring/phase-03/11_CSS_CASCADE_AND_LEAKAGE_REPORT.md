# 11 — Cascade and leakage

| Risk | Mitigation |
|------|------------|
| FT styles missing on deep links | ensure* imports on route entries + StudentLayout |
| FT styles on Home | Avoided (no ensure on public) |
| Analytics on Users | Avoided |
| CSS remains after leaving FT | Browser keeps injected CSS; selectors namespaced `.ft-*` / analytics classes — low cross-feature conflict expected |
| FOUC on lazy FT | Styles imported with route JS modules before paint of those trees |

Cross-route pixel compare: NOT_MEASURED fully → PARTIAL.
