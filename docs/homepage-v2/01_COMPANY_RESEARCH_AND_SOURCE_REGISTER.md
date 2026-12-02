# 01 — Company Research & Source Register (Homepage 2.0)

**Purpose:** Canonical, fact-checked reference for BAT TECHNO / EPROJECTO marketing copy on the EPROJECTO landing page. Use this register before writing hero text, trust badges, ecosystem mentions, or initiative claims.

**Research window:** October–December 2026  
**Primary sources:** [battechno.com](https://battechno.com) (Arabic and English), press coverage cited in owner brief (e.g. *Addustour*), and product URLs confirmed below.

**Production content rule:** Homepage 2.0 copy must not contradict this register. If a fact is not listed here, do not imply it on the public site until verified and added.

---

## 1. Legal identity & leadership

| Field | Verified fact |
|-------|----------------|
| Legal name (AR) | شركة الرجل الوطواط للتكنولوجيا |
| Legal / brand name (EN) | BATMAN TECHNOLOGY (BAT TECHNO) |
| Founded | Amman, **2017** |
| CEO | **Asim Al-Qaisi** (عاصم القيسي) |
| Corporate site | https://battechno.com |
| EPROJECTO product site | https://eprojecto.com |

**Positioning (high level, from corporate messaging):** Software and platforms, AI/automation, training and talent development, remote work enablement, and digital transformation—not limited to a single vertical.

---

## 2. Ecosystem platforms (verified on battechno)

These are **BAT TECHNO** ecosystem products/services referenced on the corporate site. On the EPROJECTO homepage they should appear only where they support credibility (e.g. “part of BAT TECHNO ecosystem”) unless a dedicated cross-link section is explicitly approved.

| Platform | Role (as stated in research brief) |
|----------|--------------------------------------|
| **EPROJECTO** | Field training and academic operations (this LMS) |
| **STUDYZHOUSE** | Learning / training |
| **BILDAZO** | Learning + community |
| **ORDERZHOUSE** | Digital orders / services |
| **GIGZHOUSE** | Freelance / digital work platform (BAT TECHNO ecosystem) |

**GIGZHOUSE verification (Dec 2026):** Corporate asset **`https://battechno.com/logos/GIGZHOUSE.4K.png`**; optimized bundle asset `frontend/src/assets/ecosystem/gigzhouse-sm.webp` (master `gigzhouse-4k.png` in repo, not imported by the app chunk). Public copy uses generic i18n role text only (`landing.json` → `ecosystem.platforms.gigzhouse`), not unverified product claims.

---

## 3. National initiative: 100k

| Item | Verified wording for public copy |
|------|----------------------------------|
| What it is | A **target** to train and qualify **100,000 Jordanians** for digital work (aspirational goal, not a completed headcount). |
| Source page | https://battechno.com/ar/100k |
| Homepage usage | May reference the initiative as corporate/national context; **must not** present “100,000” as EPROJECTO’s achieved trainee count or as a metric from the LMS database. |

---

## 4. Certiport / Pearson VUE (company-level)

| Item | Verified fact |
|------|----------------|
| Accreditation | **Certiport Authorized Testing Center** (company research cites **September 2026**) |
| Entity | Accredited to **BATMAN TECHNOLOGY** / Certiport–Pearson VUE at **company** level |
| Attribution rule | Certiport exams and testing center services are attributed to **BAT TECHNO**, not automatically to “every EPROJECTO course completion” or to university MoU scope unless contract text is archived and added to doc `02` / legal review |

**Copy guardrail:** Distinguish **platform field training** (EPROJECTO) from **vendor certification exams** (Certiport at BAT TECHNO testing center).

---

## 5. Contact & canonical URLs

| Use | URL |
|-----|-----|
| Corporate | https://battechno.com |
| EPROJECTO | https://eprojecto.com |
| 100k initiative (AR) | https://battechno.com/ar/100k |

---

## 6. Source register (traceability)

Use this table when adding or changing homepage claims. **Status** = whether the claim is cleared for Homepage 2.0 without further legal/owner sign-off.

| ID | Claim or content element | Source type | Source reference | Status | Notes |
|----|--------------------------|-------------|------------------|--------|-------|
| S-001 | Legal name AR/EN, founded 2017, CEO Asim Al-Qaisi | Corporate site | battechno.com AR/EN | Cleared | Core identity |
| S-002 | Ecosystem: EPROJECTO, STUDYZHOUSE, BILDAZO, ORDERZHOUSE | Corporate site | battechno.com AR/EN | Cleared | Core four |
| S-016 | GIGZHOUSE in BAT TECHNO ecosystem carousel | Corporate logo asset | battechno.com/logos/GIGZHOUSE.4K.png; `EcosystemSection.jsx` | Cleared | Generic i18n blurb only |
| S-003 | 100k = **target** 100,000 Jordanians, digital work | Corporate site | battechno.com/ar/100k | Cleared | Not achievement metric |
| S-004 | Certiport ATC, Sept 2026, BATMAN TECHNOLOGY | Owner research + corporate | battechno; owner brief | Cleared | Company-level only |
| S-005 | Tafila TTU MoU field training IT students | Corporate + press | battechno; Addustour | Cleared | See doc `02` |
| S-006 | Al-Ahliyya Amman cooperation agreement | Owner confirmed + press | Addustour 19 Oct 2026 | Cleared | President Prof. Ahmad Ghunaimah; Asim Al-Qaisi |
| S-007 | Isra University cooperation agreement | Owner confirmed + press | Addustour 11 Oct 2026 | Cleared | Prof. Basil Mahaftha; Mirna Qassisieh (GM) |
| S-008 | Aqaba University of Technology cooperation agreement | Corporate site EN | battechno EN | Cleared | Wording per EN site only until AR mirrored |
| S-009 | Talal Abu-Ghazaleh strategic MoU (training / DX) | Corporate / owner brief | battechno; owner brief | Cleared | **Not** a university FT partner |
| S-010 | Al-Zaytoonah — workshops, career day recognition | Owner brief | battechno / events | Cleared | Not auto “signed FT contract” |
| S-011 | Mutah — recognition / collaboration | Owner brief | battechno / homepage legacy | Cleared | Classification: collaboration |
| S-012 | Ajloun National University — recognition Dec 2025 | Owner brief | battechno / events | Cleared | Not FT MoU unless doc found |
| S-013 | Arab University College of Technology — workshops/recognition | Owner brief | battechno / events | Cleared | Collaboration tier |
| S-014 | Yarmouk — EPROJECTO homepage partner list | Product UI | `home.constants.js` PARTNER_INSTITUTIONS | Conditional | Label as legacy/collaboration pending MoU proof |
| S-015 | Ministry of Youth — homepage partner logo | Product UI | `home.constants.js` | Conditional | Existing logo strip; verify ongoing MoU separately |

---

## 7. Prohibited inventing (editorial policy)

Do **not** create or imply on the homepage:

- Text or clauses from agreement PDFs not in press or owner-verified summaries  
- Faculties, departments, or program names not mentioned in verified sources  
- Signing dates beyond those in press (e.g. Al-Ahliyya **19 Oct 2026**, Isra **11 Oct 2026**)  
- Stock or mislabeled “partner” photos presented as signing ceremonies  
- Pearson **BTEC qualification awarding** by EPROJECTO (see doc `04`)  
- Ecosystem brands beyond those cleared in §2 and §6 (e.g. unverified domains or product guarantees)  

---

## 8. Relationship to EPROJECTO product

**EPROJECTO** is the field-training and academic operations platform operated in the BAT TECHNO portfolio. Corporate facts (100k target, Certiport ATC, STUDYZHOUSE, etc.) inform **trust and ecosystem** sections; **live statistics** on the homepage must come from EPROJECTO/LMS definitions in doc `03`, not from BAT TECHNO-wide freelancer/order metrics.

---

## 9. Maintainer checklist

- [ ] New battechno page or press clip → add row to §6 before shipping copy  
- [ ] Partner tier change → update doc `02` and partners UI constants together  
- [ ] New public stat → update doc `03` and backend `landingStats` only after definition signed off  
- [ ] Certiport or BTEC wording change → legal + doc `04` review  

**Partner logos (implementation note):** FT-CONF university marks for Al-Ahliyya Amman, Isra, and Aqaba UT are stored under `frontend/src/assets/partners/*.webp`, sourced from official university sites (see comments in `academicPartners.register.js`). Aqaba official site: **https://www.aut.edu.jo**.

**Document version:** Batch 2 (GIGZHOUSE + logo sourcing sync)  
**Next review:** When battechno partnership or accreditation pages change