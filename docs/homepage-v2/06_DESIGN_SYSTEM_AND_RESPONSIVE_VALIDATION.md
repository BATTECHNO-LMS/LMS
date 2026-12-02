# 06 — Design System & Responsive Validation (Homepage 2.0)

**Purpose:** Document the **implemented** landing design tokens, scoping rules, section stack, and responsive intent for Homepage 2.0. This file does not assert that every breakpoint was formally signed off — see §5 and doc `10`.

**Scope root:** `#battechno-landing` in `frontend/src/pages/Home.jsx`.

---

## 1. Brand tokens (navy / gold / ivory)

Canonical SCSS tokens: `frontend/src/assets/styles/abstracts/_variables.scss`

| Token role | Hex / value | Usage on landing |
|------------|-------------|------------------|
| Navy (primary) | `#132d4a` | Headings, primary buttons, partner count badge |
| Navy hover | `#0e2136` | Button hover |
| Gold (accent) | `#c9a227` | Eyebrows, focus rings, transition waves, CTA accents |
| Gold soft | `#f3ead4` | Soft fills, nav hover |
| Ivory background | `#fcfaf5` (`$color-bg`, `$color-ivory`) | Page canvas |
| Cream / sand | `#f8f4ea`, `#f2ebdd` | Section headers, warm bands |
| Card | `#fffefc` | Elevated panels |
| Body text | `#243241` | Paragraph copy |
| Muted text | `#3e4c5a` | Subtitles (WCAG AA target on ivory) |

**Tailwind bridge:** `frontend/tailwind.config.js` maps `bat.*` utilities to CSS variables (`bat-bg`, `bat-primary`, `bat-accent`, etc.). Config uses `important: '#battechno-landing'` and `corePlugins.preflight: false` so global app styles are not polluted.

**Landing-specific rhythm:** `frontend/src/landing-tailwind.css` defines clamp-based spacing under `#battechno-landing`:

- `--landing-container-max: 90rem`
- `--landing-section-y`, `--landing-container-pad`, title clamps
- Section transitions use `--landing-flow-gold` / `--landing-flow-navy` (gold/navy at low alpha)

**Typography:** Tajawal, IBM Plex Sans Arabic, Inter (see `tailwind.config.js` `fontFamily.sans`).

---

## 2. Page composition (`Home.jsx`)

Implemented order (Dec 2026):

| # | Component | Section `id` (anchor) |
|---|-----------|----------------------|
| — | `HeroFloatingNav` | (header; links to anchors below) |
| 1 | `HomeHero` | `#main` entry (hero inside) |
| 2 | `ImpactStatsSection` | `impact` |
| 3 | `EntryPortalsSection` | (existing portal entry; see component) |
| 4 | `AcademicPartnersSection` | `partners` |
| 5 | `TrainingPathwaysSection` | `pathways` |
| 6 | `FieldTrainingExperienceSection` | `field-training` |
| 7 | `BtecAppliedSection` | `btec` |
| 8 | `MicroCredentialsSection` | `micro-credentials` |
| 9 | `CertificationsSection` | `certifications` |
| 10 | `StudentJourneySection` | `journey` |
| 11 | `PlatformCapabilitiesSection` | `capabilities` |
| 12 | `SolutionsSection` | `solutions` |
| 13 | `EcosystemSection` | `ecosystem` |
| 14 | `Empowerment100kSection` | `initiative-100k` |
| 15 | `AcademicNewsSection` | `news` |
| 16 | `PartnershipCtaSection` | `partnership` |
| 17 | `FaqSection` | `faq` |
| 18 | `HomeFooter` | (footer) |

`SectionTransition` variants (`from-hero`, `to-warm`, `to-surface`) sit between major bands.

**Not implemented (owner brief §7 item 16):** *Student Projects and Success Stories* — deliberately omitted until authorized content exists (see doc `11`).

**Retired v1 sections removed from `Home.jsx`:** `PortalsSection`, `LifecycleSection`, legacy `PartnersSection`, `FeaturesSection`, `TrustSection`, `CTASection` (replaced by v2 equivalents).

---

## 3. Responsive intent (as coded)

Patterns observed in v2 components (not a formal QA sign-off):

| Concern | Implementation |
|---------|----------------|
| Container width | `landing-container` + `max-width: 90rem`, fluid padding clamp |
| Grids | Tailwind breakpoints: 1 col → `sm:` / `md:` / `lg:` columns (e.g. partners, ecosystem `lg:grid-cols-5`) |
| Nav | `HeroFloatingNav`: full pill bar `xl:flex`; hamburger sheet below `xl` |
| Overflow | `overflow-x-hidden` on `#main`; sections use `landing-section-shell` |
| RTL/LTR | `dir` and `lang` on `#battechno-landing`; logical properties (`start`/`end`) in key components |
| Motion | `framer-motion` with `viewport` triggers; landing motion helpers under `components/landing/motion/` |
| Images | Partner/ecosystem logos: `loading="lazy"` where below fold; WebP/sm variants for ecosystem |

**Owner-requested viewport matrix (375–1920 px):** defined in owner brief §44; **not fully executed as a signed checklist** — see doc `10`.

---

## 4. Screenshots (evidence)

Stored under **`docs/homepage-v2/screenshots/`** (Arabic desktop captures from implementation pass):

| File | Subject |
|------|---------|
| `ar-desktop-home.png` | Full page / hero area |
| `ar-desktop-partners.png` | Academic partners |
| `ar-desktop-aau-isra.png` | AAU / Isra tiles |
| `ar-desktop-btec.png` | BTEC section |
| `ar-desktop-micro.png` | Micro-credentials section |

**Missing vs owner deliverable list (§51):** English desktop, Arabic/English mobile, Homepage Management Center UI, isolated BTEC Business framing screenshot. **Production modified: NO.**

---

## 5. Validation status

| Check | Status |
|-------|--------|
| Brand tokens match `_variables.scss` | **Yes** (code inspection) |
| All `Home.jsx` sections render without compile errors | **Yes** (`vite build` passes — doc `09`) |
| DOM: AAU, Isra, Aqaba in `#partners` | **Yes** (implementer CDP check — doc `10`) |
| Formal responsive matrix 375–1920 | **Not executed** |
| Owner visual polish pass | **Pending** |
| Accessibility audit (contrast, keyboard) | **Not executed** as formal pass |

---

## 6. Cross-links

- Architecture target vs shipped: `05_HOMEPAGE_ARCHITECTURE.md` (note: §3 pseudo-order is **superseded** by current `Home.jsx`)
- Partner tiers: `02_ACADEMIC_PARTNERSHIP_REGISTER.md`
- Tests & gaps: `10_TEST_RESULTS.md`