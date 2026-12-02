# 10 — BTEC Integration

## Audience

Categories **`BTEC_IT`** and **`BTEC_BUSINESS`** target **school students** (مدارس), explicitly **not** the university picker used for `UNIVERSITY_FT`.

Product copy (AR/EN) on the application page: training for university and BTEC students; submission does not guarantee acceptance.

## School directory (`admission_schools`)

| Field | Role |
|-------|------|
| `name_ar` / `name_en` | Public labels |
| `directorate_ar` / `directorate_en` | MOE directorate optional |
| `governorate` | Regional filter |
| `organization_id` | Optional link to platform `organizations` (institution tenant) |
| `supports_btec_it` / `supports_btec_biz` | Track eligibility flags |
| `is_verified` | Only verified schools appear in public config |
| `is_active` | Soft disable |

Public config query:

```javascript
where: { is_active: true, is_verified: true }
```

ordered by `name_ar`.

### Schools ≠ universities

- University branch uses `university_label`, faculty, major — **no** `school_id`.
- BTEC branch uses `school_id` and/or `school_label_suggested` — **no** university taxonomy required.
- Validation (frontend step 1): BTEC requires `schoolId` **or** `schoolLabelSuggested`.

## Application fields

| Field | Usage |
|-------|-------|
| `school_id` | FK to verified school |
| `school_label_suggested` | Unlisted school name (admin verification workflow TBD) |
| `btec_grade` | Grade/level text |
| `guardian_name`, `guardian_phone` | When consent path selected |
| `consent_required`, `consent_verified` | Minor/guardian coordination |

Backend: `consent_required` + missing `consentAccepted` → `ADMISSION_CONSENT_REQUIRED`.

## Pathways

Seeded pathways filtered by category:

| Code | Categories |
|------|------------|
| `web-dev`, `software-dev`, `cybersecurity` | `BTEC_IT`, `UNIVERSITY_FT` (shared IT pathways) |
| `digital-marketing`, `business-mgmt` | `BTEC_BUSINESS` |
| `field-training-general` | `UNIVERSITY_FT` only |

Wizard filters `config.pathways` where `p.categories` includes selected category.

## Delivery and scheduling

BTEC applicants select `delivery_mode` like university students. Scheduling engine treats **`category`** as hard match — a `BTEC_IT` application never lands in a `BTEC_BUSINESS` group.

Room `pathway_tags` and trainer `specializations` support competency checks for vocational pathways.

## Institution / tenant linkage

`admission_schools.organization_id` enables future mapping to **institutional portal** training enrollments (`training_*` programs for schools), parallel to university FT.

**Not implemented:**

- Auto-provision institution user from admission
- Sync with BTEC awarding body external IDs
- School suggestion approval queue

## Campaign categories

Campaign `categories[]` must include `BTEC_IT` or `BTEC_BUSINESS` for respective intakes; submit validates `body.category` membership.

## Operational distinction from Field Training

BTEC completion likely flows through **institution training programs** rather than `field_training_opportunities`. Admission statuses `ENROLLED` / `IN_TRAINING` / `COMPLETED` are placeholders until institution enrollment bridge is built (same pattern as doc 09, different target tables).