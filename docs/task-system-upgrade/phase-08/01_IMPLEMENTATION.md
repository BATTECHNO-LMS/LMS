# Phase 08 — Skills matrix, competency mapping, and evidence-based achievement

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

Phase 01–07 engines were re-verified before this phase.

## Skills catalog

Authorized administrators can create and manage configurable skill records:

- Skill code and name
- Arabic and English names
- Category
- Description
- Related academic specializations
- Competency levels
- Related skills
- Active or archived status

Illustrative families such as frontend, backend, databases, cybersecurity, AI, algorithms, DevOps, communication, and teamwork are categories an administrator may enter. They are not hardcoded ratings.

No real academic skill ratings were generated or published.

## Task-to-skill mapping

A task or an individual rubric criterion can provide evidence for one or more skills.

Each mapping stores:

- Skill relationship
- Evidence weight
- Expected competency level
- Minimum required result
- Evidence type
- Required independent assessments

Mappings start as approved when saved by authorized staff and can be revoked. A single passing task does not automatically prove mastery of every associated skill.

## Competency calculation

One canonical calculation service, `FT_COMPETENCY_V1`, uses:

- Published assessment results
- Relevant rubric criteria
- Approved task-to-skill mappings
- Independent evidence requirements
- Validated student submissions
- Configured competency rules

Repeated submissions do not create duplicate evidence. One evidence item is kept per task and criterion.

Levels:

- Not assessed
- Developing
- Demonstrated
- Proficient
- Advanced

A numerical percentage is shown only when approved published evidence and the documented weighted formula exist. Missing evidence produces Not assessed and no percentage.

Default rules require more than one independent assessment before Proficient or Advanced.

Optional-task evidence is calculated and displayed separately from mandatory training evidence. Official 20/20/40/20 scoring, completion, certificates, and publication policy were not changed.

## Student profile and reporting

Students see their own skills matrix, demonstrated skills, missing evidence, development areas, relevant completed tasks, and recommended next learning activities.

Instructors and academic staff can filter reports by student, university, specialization, opportunity, competency, and cohort, and can inspect the approved evidence behind each rating.

Competency ratings are not employment guarantees or accreditation claims.

## Recalculation

Competency snapshots are recalculated after published reviews, rubric publication, mapping changes, and revoked evidence. Historical snapshots keep the calculation payload so earlier ratings can be reproduced.
