# 02 — Academic Partnership Register (Homepage 2.0)

**Purpose:** Single classification system for universities and ministries shown on the EPROJECTO homepage partners area, press releases, and trust copy. Prevents equating “logo on site,” “directory university in DB,” and “signed field training (FT) cooperation agreement.”

**Owner overrides (mandatory):**

- **Al-Ahliyya Amman University** → **Confirmed Field Training Cooperation Agreement** (even if battechno homepage logo section not yet updated).
- **Isra University** → **Confirmed Field Training Cooperation Agreement** (same).

---

## 1. Classification tiers (definitions)

| Tier code | Public label (suggested EN) | Public label (suggested AR) | Homepage treatment |
|-----------|----------------------------|----------------------------|--------------------|
| **FT-CONF** | Confirmed field training cooperation | اتفاقية تعاون تدريب ميداني مؤكدة | Primary partner grid; may use “Field training partner” sublabel |
| **COOPERATION** | Public cooperation agreement (FT scope not confirmed) | اتفاقية تعاون (بدون تأكيد تدريب ميداني) | Collaboration row; **not** counted in FT-CONF marketing count |
| **STRAT** | Strategic partner (non-university) | شريك استراتيجي | Separate row or subsection; not mixed into university FT count |
| **COLLAB** | Academic collaboration & recognition | تعاون أكاديمي وفعاليات | Logo / quote allowed with honest sublabel; **no** “signed FT contract” language |
| **LEGACY** | Homepage legacy partner | شريك ظاهر على الصفحة الرئيسية | Keep only with disclaimer until upgraded to FT-CONF or downgraded to COLLAB |

**Do not use:** “Partner university count” from the LMS `universities` table as a substitute for **FT-CONF** count (see doc `03` — `partnerUniversitiesCount`).

---

## 2. FT-CONF — Confirmed signed field training / cooperation agreements

### 2.1 Tafila Technical University (TTU)

| Field | Detail |
|-------|--------|
| Tier | **FT-CONF** |
| Evidence | MoU referenced on battechno; *Addustour* coverage (field training for IT students) |
| Scope (verified) | Field training for IT students |
| Signatories / roles | Not expanded beyond press in this register |
| Homepage copy angle | Jordanian technical university; structured field training via EPROJECTO workflows |
| Assets | Logo in repo: `tafila-university-transparent.webp` (`home.constants.js` id: `ttu`) |

### 2.2 Al-Ahliyya Amman University

| Field | Detail |
|-------|--------|
| Tier | **FT-CONF** (owner confirmed) |
| Evidence | Owner confirmation; *Addustour* **19 October 2026** |
| Signatories (press) | University president **Prof. Ahmad Ghunaimah**; **Asim Al-Qaisi** (BAT TECHNO) |
| Themes in press (not exhaustive of PDF) | Dual study, field training, micro-credentials, Certiport preparation mentioned |
| Certiport note | Press mentions prep; **exam delivery** remains BAT TECHNO testing center unless agreement scope is legally confirmed separately |
| Homepage | Must appear in **FT-CONF** list even if battechno corporate partner logos lag |
| Website | https://www.ammanu.edu.jo |
| Assets | Logo from university site → `al-ahliyya-amman-university-transparent.webp` |

### 2.3 Isra University

| Field | Detail |
|-------|--------|
| Tier | **FT-CONF** (owner confirmed) |
| Evidence | Owner confirmation; *Addustour* **11 October 2026** |
| Signatories (press) | **Prof. Basil Mahaftha**; **Mirna Qassisieh** (General Manager, company) |
| Scope (verified) | Field training + dual study (IT) |
| Homepage | Must appear in **FT-CONF** list even if battechno corporate partner logos lag |
| Website | https://www.iu.edu.jo |
| Assets | Logo from university site → `isra-university-transparent.webp` |

### 2.4 Aqaba University of Technology

| Field | Detail |
|-------|--------|
| Tier | **FT-CONF** |
| Evidence | battechno **English** site mentions **Cooperation Agreement** |
| Scope | Described as cooperation agreement on EN site; do not add faculties or dates not on site |
| Localization | Prefer EN wording until AR corporate page verified and logged in doc `01` §6 |
| Website | https://www.aut.edu.jo (official) |
| Assets | Logo: `aqaba-university-technology-transparent.webp` (`register` id: `aqaba`) |

**FT-CONF count for marketing (verified register only):** **4** universities (TTU, Al-Ahliyya Amman, Isra, Aqaba UT) — subject to legal review if a entity is withdrawn from public claims.

---

## 3. STRAT — Strategic (non-university)

### 3.1 Talal Abu-Ghazaleh (TAG)

| Field | Detail |
|-------|--------|
| Tier | **STRAT** |
| Type | Strategic partnership / MoU |
| Focus (verified) | Training and digital transformation |
| Explicit exclusion | **Not** a university field training partner; do not increment `partnerUniversitiesCount` |

**Homepage:** Optional “Strategic ecosystem” band (TAG + corporate initiatives such as 100k), visually distinct from university logos.

---

## 4. COLLAB — Academic collaboration, events, recognition

*Not automatically FT contracts unless an MoU explicitly covers field training and is logged under FT-CONF.*

| Institution | Tier | Verified activity | Current EPROJECTO UI |
|-------------|------|-------------------|----------------------|
| **Al-Zaytoonah University of Jordan** | COLLAB | Workshops, career day recognition | Logo: `al-zaytoonah-university-transparent.webp` (`zay`) |
| **Mutah University** | **COOPERATION** | battechno alt references cooperation agreement; **field-training scope not confirmed** | Logo: `mutah-university-transparent.webp` (`mutah`) |
| **Ajloun National University** | COLLAB | Recognition (**December 2025**) | Not in current `PARTNER_INSTITUTIONS` — add only after asset + owner approval |
| **Arab University College of Technology** | COLLAB | Workshops / recognition | Not in current constants — add when artwork ready |

**Copy pattern:** “Academic collaboration and events” — avoid “signed field training agreement” unless upgraded to FT-CONF with source row in doc `01` §6.

---

## 5. LEGACY — Homepage / pending stronger contract proof

### 5.1 Yarmouk University

| Field | Detail |
|-------|--------|
| Tier | **LEGACY** (pending MoU proof) |
| Evidence | Listed on EPROJECTO homepage partner configuration |
| Code reference | `frontend/src/components/landing/home.constants.js` → `id: 'yarmouk'` |
| Required public honesty | “Homepage legacy partner / academic collaboration” unless FT-CONF evidence is added |

### 5.2 Ministry of Youth

| Field | Detail |
|-------|--------|
| Tier | **LEGACY** (ministry partner logo) |
| Evidence | Existing homepage partner logo in `PARTNER_INSTITUTIONS` (`id: 'youth'`) |
| Category | `ministry` in constants |
| Note | Validates past/current relationship on product homepage; formal MoU text not summarized in this batch |

---

## 6. Implementation status (code register)

**Source of truth in repo:** `frontend/src/features/homepage/academicPartners.register.js` (replaces legacy `home.constants.js` for public partner claims).

| Register id | Tier (implemented) | Logo on landing |
|-------------|-------------------|-----------------|
| `ttu` | FT-CONF | Yes |
| `aau` | FT-CONF | Yes — `al-ahliyya-amman-university-transparent.webp` |
| `isra` | FT-CONF | Yes — `isra-university-transparent.webp` |
| `aqaba` | FT-CONF | Yes — `aqaba-university-technology-transparent.webp` |
| `mutah` | **COOPERATION** | Yes — collaboration row |
| `zay` | COLLAB | Yes |
| `yarmouk` | LEGACY | Yes |
| `youth` | MINISTRY | Yes |
| `tag` | STRATEGIC | Name plate (no logo file) |

**FT-CONF count exposed in UI:** `FT_CONF_PARTNER_COUNT === 4` (static; never from DB `universities` table).

---

## 7. Press dates (authorized for timeline UI only)

| Date | Event |
|------|--------|
| 11 Oct 2026 | Isra University — cooperation agreement coverage (*Addustour*) |
| 19 Oct 2026 | Al-Ahliyya Amman — cooperation agreement coverage (*Addustour*) |
| Dec 2025 | Ajloun National University — recognition (no signing date claimed beyond this) |

No other signing dates should appear on the homepage without a new source row in doc `01`.

---

## 8. i18n and data keys (implementation pointer)

Partner cards read from `academicPartners.register.js` and `landing.json` → `academicPartners.*`. Legacy `PARTNER_INSTITUTIONS` in `home.constants.js` is **not** the public 2.0 source. Extend the register with:

- `partnershipTier`: `ft_conf` \| `collab` \| `legacy` \| `strategic`  
- `evidenceRef`: doc `01` source ID (e.g. `S-006`)  
- Optional `pressDate` ISO string for timeline components  

**Do not** store fabricated MoU excerpts in i18n JSON.

---

## 9. Cross-links

- Company facts & sources: `01_COMPANY_RESEARCH_AND_SOURCE_REGISTER.md`  
- Public stats (universities vs partners): `03_PUBLIC_STATISTICS_DEFINITIONS.md`  
- BTEC / micro-credentials / Certiport boundaries: `04_BTEC_AND_MICROCREDENTIAL_CONTENT.md`  
- Section placement: `05_HOMEPAGE_ARCHITECTURE.md`