# 10 — Test Results (Homepage 2.0)

**Purpose:** Record **what was actually verified** in the Homepage 2.0 implementation batch. Do not treat this list as full owner-brief §49 coverage.

**Production modified: NO.** **Production DB / migrations: NO.**

---

## 1. Summary

| Area | Verdict |
|------|---------|
| Production build | **PASS** (see §2) |
| Homepage-specific automated tests | **None added** — only adjacent unit tests rerun |
| FT partners in DOM (AAU, Isra, Aqaba) | **PASS** (manual CDP, AR) |
| English layout pass | **Not run** (honest gap) |
| CMS publish workflow | **Not implemented** |
| Student projects section | **Not shipped** (intentional) |
| Formal Lighthouse / 5× LCP | **Not run** |

---

## 2. Production build

| When | Command | Result |
|------|---------|--------|
| Implementation session | `npx vite build` (implementer) | **PASS** |
| Documentation session 2026-12-02 | `npx vite build` | **PASS** (~17.7s) |

**Home chunk (doc build snapshot):** ~69.4 kB raw, ~15.5 kB gzip.

---

## 3. Unit / integration tests (executed)

**Command:**

```text
node --test tests/brandLogo.homeNav.test.js tests/productScope.nav.test.js tests/security.phase3.ctaNavigation.unit.test.js tests/internshipJourney.publicPage.test.js
```

| File | Relevance to homepage |
|------|----------------------|
| `brandLogo.homeNav.test.js` | Touches `HeroFloatingNav.jsx`, `HomeFooter.jsx` |
| `productScope.nav.test.js` | Product nav scope |
| `security.phase3.ctaNavigation.unit.test.js` | Public CTA routes |
| `internshipJourney.publicPage.test.js` | Public route registration |

**Result:** **31 tests, 0 failures** (implementation session and doc session).

**Not run:** Dedicated tests for `academicPartners.register.js`, `FT_CONF_PARTNER_COUNT`, v2 section render, or CMS admin page.

---

## 4. Browser / DOM verification (implementer)

Environment: local Vite dev server, Arabic landing, CDP evaluation.

| Check | Result |
|-------|--------|
| Sections under `#main` render | **PASS** (17 section elements reported) |
| `#partners` text includes Al-Ahliyya / Isra / Aqaba | **PASS** |
| Broken images (`naturalWidth === 0`) | **PASS** (none) |
| Horizontal overflow per section | **PASS** (no offenders at tested widths) |
| Widths exercised | Emulated **1440×900** and **390** viewport checks |
| English locale layout | **NOT EXECUTED** |
| Live `landing-stats` API with real DB | **NOT EXECUTED** in homepage pass |

**Screenshots:** Partial Arabic desktop PNGs committed under `docs/homepage-v2/screenshots/`. Full owner screenshot matrix (EN, mobile, CMS) **incomplete** — early screenshot attempt failed (minimized IDE); later AR desktop captures exist on disk.

---

## 5. Puppeteer / isolated browser

| Asset | Role |
|-------|------|
| `frontend/tests/isolated-browser/run-smoke-puppeteer.cjs` | Authenticated app smoke; **blocks** `battechno` hosts — **not** a homepage regression harness |

**Homepage 2.0 puppeteer suite:** **NOT IMPLEMENTED.**

---

## 6. CMS / admin route

| Check | Result |
|-------|--------|
| Route registered `/admin/content-hub/homepage` | **Yes** (`router/index.jsx`) |
| Nav entry for global admin | **Yes** (`adminNavigation.js`) |
| Publish / save persistence | **No** — disabled controls |
| Automated permission E2E | **NOT EXECUTED** |

---

## 7. Data / logo sourcing (manual verification)

| Partner | Logo source | In register |
|---------|-------------|-------------|
| Al-Ahliyya Amman | `www.ammanu.edu.jo` → local `.webp` | `id: aau` FT-CONF |
| Isra | `www.iu.edu.jo` → local `.webp` | `id: isra` FT-CONF |
| Aqaba UT | `www.aut.edu.jo` (AUT seal) → local `.webp` | `id: aqaba` FT-CONF |
| GIGZHOUSE | `battechno.com/logos/GIGZHOUSE.4K.png` derivative | `EcosystemSection` only |

**FT-CONF count asserted in UI:** 4 (TTU, AAU, Isra, Aqaba). **Mutah:** `COOPERATION` tier — **not** in FT count.

---

## 8. Explicit gaps (owner brief §49 items not done)

- Backend unit tests for homepage APIs (none added; public stats unchanged)
- CMS draft/preview/publish lifecycle
- Statistics accuracy audit against doc `03`
- BTEC IT vs Business isolated test cases
- Accessibility formal pass
- Security pen-test of new admin scaffold
- English + mobile screenshot sign-off
- Performance lab (doc `09`)

---

## 9. Cross-links

- Performance: `09_PERFORMANCE_BEFORE_AFTER.md`
- Executive rollup: `11_FINAL_HOMEPAGE_V2_REPORT.md`