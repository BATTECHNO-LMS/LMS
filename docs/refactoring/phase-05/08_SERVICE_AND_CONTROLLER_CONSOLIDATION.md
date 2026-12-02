# Service and controller consolidation

| Area | Action |
|------|--------|
| Evaluation helpers | Extracted |
| Excel export services | Lazy ExcelJS only |
| Users / auth / help | Reviewed; **no decomposition** (auth deferred) |
| Controllers | No response-shape changes; evaluation controller untouched |
| Duplicate scoring | Canonical policy + scoring modules retained; no second scorer |

Canonical FT official result resolver remains the sole approved-result path.