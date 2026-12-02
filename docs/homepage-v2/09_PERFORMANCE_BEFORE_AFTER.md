# 09 — Performance Before & After (Homepage 2.0)

**Purpose:** Compare the **previous** public homepage surface area with **Home.jsx v2**, record build evidence, and separate **executed** measurements from **recommended** lab work.

**Production modified: NO.** **Deployment performed: NO.**

---

## 1. Baseline (pre–Homepage 2.0)

**Page:** `frontend/src/pages/Home.jsx` (v1 stack, documented in `05` §“Current section order”).

| Attribute | v1 baseline |
|-----------|-------------|
| Section count | **9** content bands (nav + hero through footer, excluding transitions) |
| Partner data | `home.constants.js` / legacy partners strip |
| Qualifications / BTEC / ecosystem bands | Not present as dedicated sections |
| Bundle | Single `Home` chunk; smaller than v2 (no `components/landing/v2/*` tree) |

**Baseline lab metrics (LCP, CLS, FCP, transfer size):** **NOT CAPTURED** before v2 work in this repo. Treat any pre-v2 numbers as **unknown**.

---

## 2. After (Homepage 2.0 shipped in repo)

**Page:** Same route `/` → `Home.jsx` with v2 imports.

| Attribute | v2 current |
|-----------|------------|
| Section count | **17** landing sections inside `#main` (+ floating nav + footer) |
| New code path | `frontend/src/components/landing/v2/*.jsx` (15 section modules) |
| Data | `academicPartners.register.js`, extended `landing.json` |
| Motion | Existing `framer-motion` (no new animation library) |
| Ecosystem assets | `-sm.webp` imports only; `*-4k.png` masters not bundled |

**Build evidence (re-verified 2026-12-02):**

| Check | Result |
|-------|--------|
| `npx vite build` | **PASS** (~18s local) |
| Lazy chunk `Home-*.js` (gzip) | **~15.5 kB** (build log snapshot) |
| Implementer prior build | **PASS** (reported same session as v2 implementation) |

---

## 3. Expected performance trade-offs (qualitative)

| Factor | Likely effect |
|--------|----------------|
| More sections / copy / motion nodes | Longer page, more DOM, more scroll-driven animation |
| More partner/ecosystem images | Additional image decode (mostly lazy) |
| Same provider (`LandingStatsProvider`) | One public stats API pattern retained; 60s server cache (backend) |
| No new heavy deps | No regression from new npm packages |
| Removed v1 sections | Some legacy JSX eliminated; net change still **more** content overall |

---

## 4. Recommended lab protocol (NOT YET EXECUTED)

Run under **production build + preview**, same machine profile, **5 runs** each:

1. `npm run build` && `npm run preview` (or static dist behind local nginx).
2. Lighthouse (mobile + desktop) **or** WebPageTest — record **LCP**, **CLS**, **FCP**, **TBT**, total transfer size.
3. Throttle: optional “Fast 3G” mobile profile for one run.
4. Compare against any future saved v1 tag **only if** a pre-v2 commit is identified.

**Targets (owner brief §47):** LCP ≤ 2.5s lab (where representative), CLS ≤ 0.1 — **no measured compliance claim yet**.

---

## 5. Measurement register

| Metric / check | Before v2 | After v2 | Executed? |
|----------------|-----------|----------|-----------|
| `vite build` success | Unknown archived | **PASS** | **Yes** |
| Bundle size `Home` chunk | Not recorded | ~69 kB raw / ~15.5 kB gzip | **Yes** (build log) |
| LCP (5-run median) | — | — | **No** |
| CLS (5-run median) | — | — | **No** |
| FCP | — | — | **No** |
| Long tasks count | — | — | **No** |
| Landing-stats request count per view | — | — | **No** (needs network trace) |
| Image lazy-load audit | — | Partial code review only | **No** |

---

## 6. Performance-preservation rules (still in force)

- Reuse `LandingStatsProvider`; do not poll stats.
- Keep ecosystem 4K PNGs out of the JS graph.
- Avoid new global CSS outside `#battechno-landing`.
- Respect `prefers-reduced-motion` in motion helpers (verify in future a11y pass).

---

## 7. Cross-links

- Design / responsive: `06_DESIGN_SYSTEM_AND_RESPONSIVE_VALIDATION.md`
- Test honesty: `10_TEST_RESULTS.md`
- Final executive status: `11_FINAL_HOMEPAGE_V2_REPORT.md`