# 04 — BTEC, Micro-Credentials & Certiport (Homepage 2.0)

**Purpose:** Accurate public language about qualifications, platform capabilities, and testing—so the homepage never implies EPROJECTO **awards** Pearson BTEC qualifications or conflates database entities with publicly verifiable digital badges.

---

## 1. Concept map

```mermaid
flowchart LR
  subgraph university [University academic awards]
    BTEC[BTEC IT / Business pathways]
    UniCert[University degrees and awards]
  end
  subgraph eprojecto [EPROJECTO platform]
    FT[Field training workflows]
    MC[micro_credentials table / cohorts]
    PlatCert[Platform certificates table]
  end
  subgraph battechno [BAT TECHNO company]
    ATC[Certiport Authorized Testing Center]
    Prep[Exam preparation mentioned in press]
  end
  BTEC --> UniCert
  BTEC -.->|students use FT when enrolled| FT
  FT --> MC
  FT --> PlatCert
  Prep -.-> ATC
```

**Solid lines:** verified product relationships.  
**Dotted lines:** supporting workflow or press-mentioned prep—not automatic qualification issuance by EPROJECTO.

---

## 2. BTEC (Pearson) — what we may say

### 2.1 Verified

- Universities run **BTEC IT** and **BTEC Business** (and related) pathways under their own accreditation.
- **EPROJECTO supports field training workflows** that BTEC students can use when enrolled through the **university portal** (applications, placements, attendance, reports—standard FT module behavior).
- Press on **Al-Ahliyya Amman** mentions **dual study**, **field training**, **micro-credentials**, and **Certiport preparation** in the context of cooperation with BAT TECHNO—not a claim that EPROJECTO is a BTEC awarding body.

### 2.2 Prohibited claims

- “EPROJECTO awards Pearson BTEC qualifications.”
- “Complete BTEC on EPROJECTO” as a consumer purchase separate from university enrollment.
- Naming specific BTEC units or Pearson registration numbers unless published by the partner university.

### 2.3 Suggested homepage copy (EN template)

> “EPROJECTO connects university BTEC and dual-study students to structured **field training**—logging, supervision, and academic reporting—while qualifications remain **awarded by the university** and Pearson BTEC rules.”

Arabic equivalent should track the same legal split (منصة التدريب الميداني ≠ جهة منح BTEC).

---

## 3. Micro-credentials on the platform

### 3.1 Platform capability (confirmed in codebase)

| Layer | Evidence | Meaning for homepage |
|-------|----------|-------------------|
| Data model | `micro_credentials` in Prisma schema | Programs/tracks managed in admin |
| Delivery | `tracks` → `micro_credentials` → `cohorts` → `enrollments` | Academic cohort-based delivery |
| Admin UX | Micro-credentials CRUD under admin routes | Operational, not merely marketing text |

**`microCredentialsCount` on landing** counts **defined** micro-credential records, not learner completions (see doc `03`).

### 3.2 “Issued verified digital badges publicly”

| State | Guidance |
|-------|----------|
| Platform can issue **certificates** (`certificates` table, `issued` status) | OK to reference `certificatesCount` with honest definition |
| Open Badge / public skills passport with employer verification | **Partial / evolving** — do not claim global badge directory unless product ships |
| Marketing term **Skills Passport** | **FUTURE concept** — label clearly in UI as roadmap or omit |

Use wording such as: **“Micro-credential programs and cohort-based credentials on EPROJECTO”** vs **“Nationwide verified skills passport”** (future).

### 3.3 Cooperation agreement context (Al-Ahliyya)

Press mentions **micro-credentials** alongside FT and Certiport prep. Homepage may say partner universities pursue **stackable credentials** in cooperation with BAT TECHNO **where programs are configured on EPROJECTO**—without stating every partner MC is live day one.

---

## 4. Certiport & Pearson VUE

| Fact | Homepage attribution |
|------|----------------------|
| BATMAN TECHNOLOGY is a **Certiport Authorized Testing Center** (research cites Sept 2026) | Trust strip: “Certiport testing through BAT TECHNO” |
| Exams delivered under Certiport / Pearson VUE rules | Link to corporate site; not `/student` routes |
| EPROJECTO course completion | Does **not** automatically equal Certiport certification |

**Press mention (Certiport prep)** at Al-Ahliyya: acceptable as “preparation pathways associated with cooperation” if paired with footnote that exams sit at **company ATC**, not inside every LMS completion certificate.

---

## 5. Skill areas — illustrative pathway themes

Use only when **not** sold as separate purchasable courses on battechno/eprojecto without SKU proof. Mark as **illustrative applied training themes** for FT and dual-study alignment:

| Theme | Status | Notes |
|-------|--------|-------|
| Software development & IT support | Illustrative | Aligns with TTU / Isra IT FT scope |
| Business technology & digital operations | Illustrative | Aligns with BTEC Business FT use case |
| AI literacy & automation in workplace | Illustrative | Matches corporate BAT TECHNO focus; not a standalone guaranteed course |
| Professional skills (communication, teamwork) | Illustrative | Generic FT competency logging |
| Certiport-aligned productivity / vendor exams | **Conceptual + ATC** | Prep may exist; exam = BAT TECHNO ATC |

**Confirmed vs conceptual tag for content authors:**

- **Confirmed:** FT workflows, MC admin module, platform certificates, Certiport ATC at BAT TECHNO.
- **Conceptual / future:** Skills Passport, public badge gallery, unified “training hours” KPI.

---

## 6. Trust section alignment

Current `TRUST_KEYS` in `home.constants.js`: `rbac`, `audit`, `certificates`, `institutions`.

Homepage 2.0 additions (content only, no new legal claims):

- **`qualifications-boundary`** — BTEC/university awards vs platform certificates  
- **`certiport-atc`** — Company testing center (with link to battechno)  
- Keep **`certificates`** tied to `certificatesCount` definition  

---

## 7. FAQ snippets (ready for i18n)

**Q: Does EPROJECTO give me a BTEC?**  
A: No. Your university awards BTEC and degree qualifications. EPROJECTO organizes field training and academic operations.

**Q: What is a micro-credential here?**  
A: A university-configured program on EPROJECTO, usually delivered through cohorts and assessments—not automatically a Pearson BTEC.

**Q: Where do I take Certiport exams?**  
A: Through BAT TECHNOLOGY’s Certiport Authorized Testing Center; ask your university or BAT TECHNO channels for scheduling.

---

## 8. Related documents

- Company & ATC: `01_COMPANY_RESEARCH_AND_SOURCE_REGISTER.md`  
- Partner press scope: `02_ACADEMIC_PARTNERSHIP_REGISTER.md`  
- Count definitions: `03_PUBLIC_STATISTICS_DEFINITIONS.md`  
- Layout placement: `05_HOMEPAGE_ARCHITECTURE.md`