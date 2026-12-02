# 14 — Training Impact Record (Public Achievement Statistics)

**Purpose:** Define every public achievement metric so platform counts, historical imports, and BTEC categories never mix incorrectly.

## 1. Sources

| Source | Use |
|--------|-----|
| **Platform FT** | Approved `field_training_applications` for active users with role `student` |
| **Completion letters** | `field_training_completion_letters` with `status = issued` (regeneration updates the same row) |
| **Historical** | `system_settings.homepage_historical_achievements_v1` records with `verificationStatus=verified` and `publicationApproved=true` |
| **BTEC platform** | `training_programs` / enrollments matched by BTEC IT / Business keywords — only when identifiable |
| **Partner register** | Logos / partnership labels only — not trainee counts |

## 2. Platform trainee definitions

| Metric | Definition |
|--------|------------|
| `totalTrainees` | Distinct `student_id` with ≥1 approved FT application |
| `activeTrainees` | Distinct students in active training lifecycle, no completion letter yet, not completed/failed/expelled |
| `completedTrainees` | Distinct students with `training_status=completed` OR issued letter |
| `issuedLetters` | Count of letter rows with `status=issued` (one per application; downloads/regens do not add rows) |
| `uniqueLetterRecipients` | Distinct `student_id` among issued letters |
| `completedHours` | Sum of `completed_training_hours` on approved student apps |
| `participatingUniversities` | Universities with ≥1 attributed approved FT trainee |
| `participatingInstitutions` | Active `organizations` type `INSTITUTION` with ≥1 training enrollment (when present) |
| `completedPrograms` | Archived FT opportunities + COMPLETED/ARCHIVED training programs |

**University attribution:** `COALESCE(opportunity.university_id, users.primary_university_id)`.

## 3. Historical merge rules

- Never blindly add historical totals into platform totals.
- Public payload exposes `platform`, `historicalPublished`, and optional `combined` only when `excludePlatformOverlap=true` on the historical record **and** admin marked it for combined display.
- Supporting evidence and admin notes are **admin-only**.
- Audit entries append on create/update/verify/publish.

## 4. BTEC

- Separate categories: `btec_it`, `btec_business`.
- Platform match: program `title`/`code`/`field` ILIKE patterns (`%btec%` + IT/Business keywords).
- If platform match is empty, show published historical BTEC rows only.
- Copy must not claim Pearson awarding authority.

## 5. Privacy

Public responses contain aggregates and institution identity only — never student PII, grades, or letter PDFs.
