# 13 — Route payload matrix

| Route | Boot JS graph before | After | Notes |
|-------|----------------------|-------|-------|
| Home / public | ~866 KB | **~547 KB** | No lucide preload; boot i18n only |
| Login | same boot | same | framer with auth chunk |
| Admin Users | boot + dashboard locales | boot + dashboard locale chunks | no FT JSON |
| Admin FT | + FT manage + FT locales | FT locales on demand | tabs still lazy |
| Analytics | + recharts when opened | unchanged pattern | analytics i18n gated |
| Student portal | was full i18n | FT locale via StudentLayout | FT CSS still (Phase 3) |

Unexpected heavy boot libs after: **none** (recharts/framer/xlsx not in index.html preloads).
