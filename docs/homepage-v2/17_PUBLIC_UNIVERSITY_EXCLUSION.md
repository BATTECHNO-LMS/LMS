# Public university exclusion (BATUNI)

## Purpose

`جامعة باتيوني` / **BatUni** (`batuni.edu`) is a **dev/staging test tenant** seeded via `scripts/lib/testAccountsCatalog.js`. It must not appear in public directories, participation counts, registration pickers, or public achievement breakdowns.

## Mechanism

Canonical module: `backend/src/shared/universities/publicUniversityExclusion.js`.

Exclusion matches any of:

- `notes` containing `test_accounts=true`
- Arabic name `جامعة باتيوني`
- English name containing `batuni`
- website containing `batuni.edu`
- code `BATUNI` / `BAT`
- email domain `batuni.edu` on `university_email_domains`

Wired into:

- Landing active universities + public university counts (`landingStats.repository`)
- Training Impact Record platform aggregates + university breakdown (`trainingAchievements.repository`)
- Self-service registration university list (`auth.repository`)

University create/update invalidates landing-stats and training-achievements caches.

## Data preservation

- No destructive delete and no cascade removal of users, enrollments, attendance, letters, or documents.
- Test accounts and BatUni rows remain in the database for internal QA.
- Public aggregates **omit** trainees/hours/letters whose resolved university matches exclusion criteria so demo data does not inflate published statistics.
- Official Mutah report population already excludes `@batuni.edu` emails (`fieldTrainingEvaluation.officialPopulation.js`).

## Frontend

Jordan static directory / Internship Journey never listed BatUni. Public UI logos resolve through `frontend/src/features/homepage/universityLogos.register.js` (official assets only).
