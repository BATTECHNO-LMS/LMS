# EPROJECTO LOCAL CLEANUP MANIFEST

Generated: 2026-11-17  
Scope: local performance audit — **no production deploy**, DB out of scope.

## Action legend

| Action | Meaning |
|---|---|
| DELETE | High-confidence unused; safe to remove |
| OPTIMIZE | Needed, but oversized / mis-scoped |
| KEEP | Required |
| REVIEW | Likely unused or legacy; needs human confirm |

---

## Group A — SAFE DELETE (applied this pass)

| Path | Size | Why Unused | References | Action |
|---|---:|---|---|---|
| `frontend/src/features/analytics/analyticsExport.js` | 6.5 KB | No importers; dead export module | none in src/tests | DELETE |
| `frontend` dep `xlsx` | install ~7.3 MB | Only consumed by dead `analyticsExport.js`; Excel downloads use server blobs | package.json, vite manualChunks | DELETE |
| `frontend/src/assets/images/battechno-lms-logo-transparent.png` | 376 KB | Brand uses `eprojecto-logo.webp` / BATTECHNO webp | none | DELETE |
| `frontend/src/assets/images/eprojecto-logo.png` | 317 KB | Runtime uses `.webp`; `public/eprojecto-logo.png` kept for OG | BrandLogo → webp; index.html → public PNG | DELETE |
| `frontend/src/assets/images/batman-logo.png` | 69 KB | No importers | none | DELETE |
| `frontend/src/assets/images/Online learning-amico.svg` | 248 KB | Landing ships copy `landing/illustrations/features-dashboard.svg` | prepare script only | DELETE |
| `frontend/src/assets/images/Webinar-bro.svg` | 43 KB | Landing uses copied illustrations | prepare script only | DELETE |
| `frontend/src/assets/images/Certification-pana.svg` | 46 KB | Landing uses copied illustrations | prepare script only | DELETE |
| `frontend/src/assets/images/Blog post-bro.svg` | 26 KB | Landing uses copied illustrations | prepare script only | DELETE |
| `frontend/public/partners/mutah.png` | 102 KB | Superseded by src webp partners | prepare script only | DELETE |
| `frontend/public/partners/tafila-tech.png` | 257 KB | Superseded by src webp | prepare script only | DELETE |
| `frontend/public/partners/yarmouk.png` | 94 KB | Superseded by src webp | prepare script only | DELETE |
| `frontend/public/partners/zaytoonah.png` | 65 KB | Superseded by src webp | prepare script only | DELETE |
| `frontend/public/partners/youth-ministry.png` | 52 KB | Superseded by src webp | prepare script only | DELETE |
| `frontend/public/partners/digital-economy.png` | 31 KB | Not in live partner strip | prepare script only | DELETE |
| `frontend/public/partners/*-transparent.png` (6 files) | ~573 KB | Live UI imports hashed webp from `src/assets/partners` | none in runtime | DELETE |

## Group B — OPTIMIZE (not deleted)

| Path | Size | Why | Action |
|---|---:|---|---|
| `frontend/src/assets/landing/illustrations/features-dashboard.svg` | 248 KB | Shipped on Home; largest runtime image asset | OPTIMIZE |
| `frontend` initial `index-*.js` | 624 KB / ~175 KB gz | Shell + shared modules; lucide preloaded | OPTIMIZE |
| `frontend` initial `index-*.css` | 423 KB / ~66 KB gz | Global SCSS compile of all page partials | OPTIMIZE |
| `framer-motion` chunk | 125 KB / ~41 KB gz | Loaded with Home/auth motion | OPTIMIZE (already route-chunked) |
| `recharts` chunk | 398 KB / ~115 KB gz | Analytics only (lazy) | KEEP / OK |
| `AdminFieldTrainingManagePage` chunk | 300 KB / ~78 KB gz | Heavy admin route (lazy) | OPTIMIZE later |
| Dual icon stacks `lucide-react` + `react-icons` | — | Both used; lucide in initial | OPTIMIZE consolidate |

## Group C — KEEP

| Path | Why |
|---|---|
| `frontend/public/eprojecto-logo.png` | OG / social meta |
| `frontend/public/favicon.png`, `apple-touch-icon.png` | Browser chrome |
| `frontend/src/assets/images/eprojecto-logo.webp` | BrandLogo |
| `frontend/src/assets/images/Learning-bro.svg` | IllustratedStatusLayout |
| `frontend/src/assets/partners/*.webp` | Live PartnersSection |
| `frontend/src/assets/landing/illustrations/*` (except optimize target) | Live landing |
| Lazy route map `lazyPages.js` | Already splits admin/FT/analytics |

## REVIEW (not deleted)

| Path | Size | Notes |
|---|---:|---|
| `backend/tmp/**` | ~70 MB | Generated local artifacts; gitignored pattern incomplete locally |
| `backend/uploads/**` | ~100 MB | Runtime uploads; do not delete blindly |
| `.deploy-tools/lms-deploy.tar.gz` | ~3.5 MB | Deploy artifact |
| Root `BATTECHNO_LMS_TAFILA_*.json/csv/md` | ~2 MB+ | Docs/dry-runs; repo clutter only |
| `frontend/scripts/prepare-landing-illustrations.js` | — | Still references deleted sources; update or leave for regenerate from landing copies |

## Not deleted (explicit)

- No SCSS big-bang migration
- No UI redesign
- No production deploy
- No DB changes
