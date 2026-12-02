# 05 — Homepage Architecture (EPROJECTO 2.0)

**Purpose:** Target information architecture and section order for the public landing page, aligned with owner briefing (company facts, partnership tiers, honest statistics, BTEC/micro-credential boundaries) and **reuse of the existing React/Vite landing stack**.

**Stack anchors:**

| Layer | Location |
|-------|----------|
| Page shell | `frontend/src/pages/Home.jsx` |
| Sections | `frontend/src/components/landing/*` |
| Constants | `frontend/src/components/landing/home.constants.js` |
| Live stats | `frontend/src/features/landing/*`, `LandingStats.jsx` |
| Styles | `frontend/src/landing-tailwind.css`, `landing-backgrounds.css`, `phone-device.css` |

**Current section order (v1 baseline in `Home.jsx`):**

1. `HeroFloatingNav`
2. `HomeHero` (+ inline `LandingStats`)
3. `EntryPortalsSection`
4. `PortalsSection`
5. `LifecycleSection`
6. `PartnersSection`
7. `FeaturesSection`
8. `TrustSection`
9. `CTASection`
10. `HomeFooter`

---

## 1. Owner-requested Homepage 2.0 narrative flow

The 2.0 structure keeps proven UX patterns (hero → portals → lifecycle → partners) and inserts **verified corporate/academic layers** without breaking the single-scroll story.

| # | Section ID | Working title | Primary message | Implementation strategy |
|---|------------|---------------|-----------------|-------------------------|
| 1 | `nav` | Floating nav | Login portals + anchor links to partners, qualifications, stats | Extend `HeroFloatingNav` anchor map |
| 2 | `hero` | Hero | EPROJECTO = academic field training & operations platform | Reuse `HomeHero`; refresh i18n per doc `01` |
| 3 | `hero-stats` | Live impact strip | Honest LMS metrics only | Reuse `LandingStats` variant `inline`; tooltips from doc `03` |
| 4 | `ecosystem` | BAT TECHNO ecosystem (compact) | EPROJECTO within STUDYZHOUSE, BILDAZO, ORDERZHOUSE portfolio | **New** slim band or extend hero subcopy; no Gigzhouse |
| 5 | `initiative-100k` | National digital work context | **Target** 100k Jordanians; link out to battechno.com/ar/100k | **New** `InitiativeBand.jsx` or CTA subsection — not a fake counter |
| 6 | `entry-portals` | Who signs in here | Admin, instructor, student, reviewer | Reuse `EntryPortalsSection` |
| 7 | `portals` | Institution / role portals | Deeper portal cards + phone preview | Reuse `PortalsSection` |
| 8 | `lifecycle` | From design to verification | Academic lifecycle | Reuse `LifecycleSection`; optional FT step emphasis in i18n |
| 9 | `partners-ft` | Field training partners | **FT-CONF** four universities + honest labels | Evolve `PartnersSection` → tiered grids (doc `02`) |
| 10 | `partners-collab` | Collaboration & recognition | COLLAB + LEGACY with sublabels | Second row in `PartnersSection` or `PartnerCard` tier prop |
| 11 | `strategic` | Strategic partners | TAG MoU; training / digital transformation | **New** small row; not counted as universities |
| 12 | `features` | Platform capabilities | RBAC, universities, MC, FT, analytics | Reuse `FeaturesSection` + `FEATURE_KEYS` |
| 13 | `qualifications` | BTEC, micro-credentials, Certiport | Boundaries from doc `04` | **New** `QualificationsSection.jsx` or expand `TrustSection` |
| 14 | `trust` | Security & audit | RBAC, audit, certificates, institutions | Reuse `TrustSection`; add ATC + qualification boundary keys |
| 15 | `stats-wide` | Optional full-width stats | Secondary metrics (attendance, MC count) if defined | Reuse `LandingStats` `grid` variant |
| 16 | `cta` | Register / contact | University onboarding + eprojecto.com | Reuse `CTASection` |
| 17 | `footer` | Footer | battechno.com, legal, language | Reuse `HomeFooter` |

`SectionTransition` variants (`from-hero`, `to-warm`, `to-surface`) stay between major bands to preserve visual rhythm.

---

## 2. Component reuse vs new work

| Need | Reuse | New / extend |
|------|-------|----------------|
| Motion, count-up, stagger | `frontend/src/components/landing/motion/*` | — |
| Partner logos | `PartnerCard.jsx`, assets in `src/assets/partners/` | Logos for Al-Ahliyya, Isra, Aqaba UT; tier badges |
| Stats API | `landingStats.service.js` (backend) | `partnerUniversitiesCount`, `distinctTraineesCount` later |
| Phone mock | `BattechnoPhoneApp`, `PhoneHomeDashboard` | Optional 100k / ecosystem slide in phone carousel |
| i18n | `landing` namespace JSON | Keys for tiers, tooltips, qualifications FAQ |
| Corporate links | — | External links only to verified URLs in doc `01` |

**Principle:** Prefer **i18n + constants** changes over forked pages; add components only for tiered partners, 100k band, and qualifications boundary.

---

## 3. Proposed `Home.jsx` composition (target)

Pseudo-order for implementers (not yet coded in this doc batch):

```jsx
<LandingStatsProvider>
  <HeroFloatingNav />
  <HomeHero />                    {/* includes LandingStats inline */}
  <EcosystemBand />               {/* new, optional */}
  <Initiative100kBand />          {/* new */}
  <EntryPortalsSection />
  <PortalsSection />
  <LifecycleSection />
  <PartnersSection tiered />      {/* FT-CONF | COLLAB | LEGACY */}
  <StrategicPartnersSection />    {/* TAG */}
  <FeaturesSection />
  <QualificationsSection />       {/* BTEC / MC / Certiport */}
  <TrustSection />
  <LandingStats variant="grid" /> {/* optional */}
  <CTASection />
  <HomeFooter />
</LandingStatsProvider>
```

Exact file names may fold into existing sections to minimize bundle size (e.g. `EcosystemBand` as part of `HomeHero`).

---

## 4. Content dependency matrix

| Section | Doc dependency |
|---------|----------------|
| Ecosystem, 100k, Certiport | `01_COMPANY_RESEARCH_AND_SOURCE_REGISTER.md` |
| Partners | `02_ACADEMIC_PARTNERSHIP_REGISTER.md` |
| Hero stats, wide stats | `03_PUBLIC_STATISTICS_DEFINITIONS.md` |
| Qualifications, trust | `04_BTEC_AND_MICROCREDENTIAL_CONTENT.md` |

---

## 5. Accessibility & SEO

- Keep skip link `#main` and `dir` / `lang` from `Home.jsx`.
- Partner logos: meaningful `alt` = institution name, not “strategic partner” unless true.
- External links (battechno, 100k): `rel="noopener noreferrer"` and visible URL in footer.
- Do not mark up **target** 100k as `StructuredData` `QuantitativeValue` for EPROJECTO.

---

## 6. Out of scope for this architecture batch

- Gigzhouse or unverified ecosystem brands  
- Hard-coded FT-CONF count in API (use register-driven config per doc `03`)  
- Production deploy or feature flags (documentation only; **Production modified: NO**)

---

## 7. Acceptance criteria (for a future implementation PR)

- [ ] FT-CONF four universities visible with correct tier labels  
- [ ] Al-Ahliyya & Isra present regardless of battechno logo lag  
- [ ] Yarmouk labeled legacy/collaboration unless MoU added  
- [ ] No BTEC awarding claim; Certiport attributed to BAT TECHNO  
- [ ] Live stats match doc `03`; no corporate order/freelancer numbers  
- [ ] 100k presented as outbound initiative link, not LMS metric  

---

## 8. Document index

1. `01_COMPANY_RESEARCH_AND_SOURCE_REGISTER.md`  
2. `02_ACADEMIC_PARTNERSHIP_REGISTER.md`  
3. `03_PUBLIC_STATISTICS_DEFINITIONS.md`  
4. `04_BTEC_AND_MICROCREDENTIAL_CONTENT.md`  
5. `05_HOMEPAGE_ARCHITECTURE.md` (this file)