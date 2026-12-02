# 09 — Field Training Integration

## Intended bridge

Per domain architecture (doc 02), **`UNIVERSITY_FT`** applicants are university students seeking **field training (FT)** placement hours. Admission is the **pre-enrollment operational layer**; canonical training progress remains on existing `field_training_*` and enrollment tables.

Target flow:

```
UNIVERSITY_FT application → review → schedule → CONFIRMED
  → ENROLLED (admission) → link user / create FT application or opportunity enrollment
  → IN_TRAINING → COMPLETED (admission mirrors operational milestone)
```

## What the codebase does today

### Shared UX taxonomy

`TrainingApplicationPage` imports:

- `JORDAN_UNIVERSITIES`, faculty/major taxonomy from `internshipJourney.*`
- `HOURS_OPTIONS`, `DEFAULT_HOURS` from `internshipJourney.data.js`

This aligns **labels and hour expectations** with the public internship journey and FT opportunity flows without writing to `field_training_applications` on submit.

### Application persistence

University track stores on `admission_applications`:

- `university_label`, `university_id` (optional UUID — not set by current form)
- `faculty_label`, `major_label`, `academic_year`, `university_student_no`
- `required_hours` (typically 80–300)
- `category = UNIVERSITY_FT`

Pathway **`field-training-general`** is seeded in `DEFAULT_PATHWAYS` for this category.

### Downstream hook (schema only)

| Field | Purpose |
|-------|---------|
| `linked_user_id` | Platform user after account linkage |
| Status `ENROLLED` → `IN_TRAINING` | Intended trigger to open FT enrollment |

**No backend service** currently:

- Creates `field_training_applications` from admission rows
- Maps `admission_training_groups` to `field_training_opportunities`
- Copies supervisor or university tenant context

### Notifications

`admission.applications.service.js` imports `createNotificationForUser` but submit path leaves staff ping as empty try/catch — FT notification rules (`STUDENT_ENROLLED`, etc.) are **not** wired to admission events.

## Integration design (recommended next slice)

1. **On `CONFIRMED` or `ENROLLED`** — staff or automated job:
   - Resolve `university_id` from label via existing university profile tables
   - Match pathway to FT opportunity (by code or admin mapping table)
2. **Create FT application** with `required_hours` from admission
3. Set `admission_applications.linked_user_id` when trainee registers/logs in
4. Transition admission to `IN_TRAINING` when FT `training_status` enters `in_training` (webhook or polling)

## Non-goals in current module

- No changes to FT attendance, tasks, or completion letter logic
- No QR or logbook hooks
- BTEC categories do **not** use this integration path (see doc 10)

## Risk if integration is skipped

University applicants may complete admission scheduling while FT records remain disconnected — reporting on “accepted trainees” would double-count unless admission `COMPLETED` is defined as operational closure **after** FT completion linkage.

## Testing status

Cross-module integration tests **not present** in repository (doc 13).