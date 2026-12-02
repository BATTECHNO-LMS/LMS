# 05 — CMS tenant and targeting security

Evidence: `manifests/cms-tenant-security.json` (**8/8 PASS**)

| Check | Result |
|---|---|
| University-scoped popup visible to uni A | PASS |
| Same popup hidden from uni B | PASS |
| Empty `target_university_ids` visible to both (existing semantics) | PASS |
| DRAFT not listed in active | PASS |
| Opportunity-specific requires context | PASS |
| Opportunity-specific hidden without context | PASS |
| University announcement visible to A / hidden from B | PASS |

## Null / empty semantics (preserved; not redesigned)

- Empty university array → no university filter (global for that dimension).
- Null `target_opportunity_id` / `target_session_id` → no filter.
- Non-empty university array → must include user university.
- New columns default null/empty and do **not** broaden access beyond prior empty-array behavior.
