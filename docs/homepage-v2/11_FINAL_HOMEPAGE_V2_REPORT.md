# 11 — Final Homepage 2.0 Report

**EPROJECTO — HOMEPAGE 2.0**  
**Report date:** 2026-12-02  
**Scope:** Local repo implementation + documentation; **not** production deployment.

---

## Implementation status

| Item | Status |
|------|--------|
| Overall | **Foundation delivered** — new v2 section stack, verified partner register, bilingual copy, admin scaffold |
| Owner brief “complete CMS + publish” | **Not delivered** (scaffold only) |
| Owner brief “student projects” section | **Not shipped** (no approved content) |
| Owner visual polish pass | **Pending** |
| Performance lab (5× LCP) | **Pending** |

**Production modified: NO**  
**Deployment performed: NO**

---

## New homepage sections (shipped)

`Home.jsx` wires **17** content sections (see doc `06` table): impact stats, portals entry, academic partners, pathways, field training, BTEC, micro-credentials, certifications, student journey, capabilities, solutions, ecosystem (incl. GIGZHOUSE), 100k initiative, academic news, partnership CTA, FAQ, footer.

---

## Verified academic partners

**Register:** `frontend/src/features/homepage/academicPartners.register.js`  
**FT-CONF count:** **4** — Tafila TTU, Al-Ahliyya Amman, Isra, Aqaba University of Technology.

| University | Status |
|------------|--------|
| **Al-Ahliyya Amman University** | **FT-CONF**, logo + website on landing, press date 2026-10-19 |
| **Isra University** | **FT-CONF**, logo + website on landing, press date 2026-10-11 |
| Aqaba University of Technology | **FT-CONF**, logo + https://www.aut.edu.jo |
| Mutah University | **COOPERATION** (not FT-CONF) |
| Talal Abu-Ghazaleh | **STRATEGIC** (non-university) |

---

## Original university logos integrated

**Yes** for FT-CONF and collaboration row entries with approved assets under `frontend/src/assets/partners/*.webp` (AAU, Isra, Aqaba from official university sites; TTU and others from existing repo assets).

**GIGZHOUSE:** Corporate asset from battechno logo URL → `frontend/src/assets/ecosystem/gigzhouse-sm.webp`.

---

## Actual statistics displayed

**Impact strip** uses existing `LandingStatsProvider` / public `landing-stats` API plus **static** `FT_CONF_PARTNER_COUNT` from the register (not DB university count). Metric definitions remain in doc `03`. Full accuracy audit against DB: **not executed**.

---

## BTEC / micro-credentials / certifications

| Area | Status |
|------|--------|
| BTEC IT + Business | **Content sections** (`BtecAppliedSection`) per doc `04` boundaries — no Pearson awarding claims |
| Micro-credentials | **Section shipped**; availability wording per doc `04` |
| Certifications / Certiport | **Section shipped** — company-level ATC attribution only |
| Skills Passport | **Future / narrative** copy where labeled in i18n — not a product feature |

---

## Academic agreements and news

**`AcademicNewsSection`:** Press-backed items for AAU, Isra, TTU, Mutah; **no fabricated signing photos**.

---

## Homepage Management Center

**Route:** `/admin/content-hub/homepage`  
**Status:** **Scaffold** — read-only partner table, in-memory section toggles, disabled save/publish. See doc `07`.

---

## Arabic RTL / English LTR

**Implemented** via `useLocale` + `landing.json` (ar/en). **English layout validation:** not formally signed off (doc `10`).

---

## Mobile responsiveness

Responsive Tailwind patterns in v2 components; **full breakpoint matrix not certified.**

---

## API changes

**None** for homepage CMS. Existing public landing-stats endpoints unchanged.

---

## Database changes or proposals

**Applied:** **None** (no Prisma migrations for Homepage 2.0).  
**Proposed only:** `homepage_sections` / `homepage_partners` in doc `08`.

---

## Security tests

No new homepage-specific security suite. Admin route reuses existing `ADMIN_ROLE_SET` shell (not E2E-proven).

---

## Performance before and after

**Build:** PASS. **Lab LCP/CLS:** not measured — doc `09`.

---

## Final test results

Doc `10` — build PASS, 31 adjacent unit tests PASS, DOM check for AAU/Isra/Aqaba PASS (AR). Gaps: EN layout, CMS publish, dedicated register tests, Lighthouse.

---

## Remaining limitations

1. **CMS:** No persisted draft/publish; public site is code + i18n + register only.  
2. **Admin catalog drift:** `homepageAdmin.shared.js` section catalog still reflects pre-v2 planning names (e.g. `PortalsSection`) — does not mirror shipped `Home.jsx` 1:1.  
3. **Student projects / success stories:** Omitted per content-safety rule.  
4. **Performance numbers:** Pending 5-run lab protocol.  
5. **Owner visual polish:** Pending review pass.  
6. **Screenshots:** Partial AR desktop set only under `docs/homepage-v2/screenshots/`.  
7. **SEO / structured data sweep:** Not in this batch.  
8. **Middle East University, Ajloun, AUCT:** Not in register — not verified for public claims.

---

## Documentation index

| # | File |
|---|------|
| 1–5 | Research, partners, stats, BTEC, architecture |
| 6 | Design system & responsive (this batch) |
| 7 | CMS implementation |
| 8 | Database compatibility |
| 9 | Performance before/after |
| 10 | Test results |
| 11 | This report |

---

## Sign-off fields (owner brief §53)

| Field | Value |
|-------|-------|
| Production modified | **NO** |
| Deployment performed | **NO** |
| Ready for owner review | **Yes** (with limitations above) |