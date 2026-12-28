# Phase 12 — Evidence-based student portfolio and career readiness profile

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

Phase 01–11 engines were re-verified before this phase. Official Field Training scoring remains Attendance 20 / POST 20 / Tasks 40 / Professional Behavior 20. PRE stays diagnostic.

The existing opportunity evidence portfolio, competency snapshots, issued certificates, completion letters, passed assignments, and team-project membership remain the source of verified achievements. This phase adds a student-level career portfolio rather than a fabricated CV or credential generator.

## Student portfolio

Students can organize:

- Professional introduction
- Academic background
- Career interests
- GitHub, portfolio, CV, and LinkedIn links
- Selected verified achievements
- Project showcase entries

Student-authored claims are labeled separately from platform-verified training achievements.

Verified lists include only:

- Completed training programs
- Passed assignments (`approved` or `graded`)
- Verified team-project membership
- Current competency snapshots at `DEMONSTRATED`, `PROFICIENT`, or `ADVANCED`
- Issued certificates and completion letters

Unsupported qualifications and unassessed or developing competency levels are omitted. Proficiency is never invented.

## Project showcase

Students can record project name, description, technologies, individual contribution, screenshot names, demonstration URL, repository reference, and related verified evidence IDs.

A showcase entry can link only to a team project the student belongs to. Team member personal information stays hidden. Evidence IDs that are not in the student's verified set are dropped.

## Career readiness dashboard

Six configurable activities are seeded:

- CV development
- LinkedIn optimization
- Portfolio preparation
- Technical project documentation
- Interview preparation
- Job application readiness

An activity is complete only when approved assignment evidence matches a mapped task or configured keyword. Filling a URL alone does not complete an activity. The dashboard shows completion counts and evidence titles. It does not calculate an employability score or guarantee employment.

## Portfolio export

Students can download an English or Arabic PDF built from the existing `renderHtmlToPdf` infrastructure and EPROJECTO navy/gold styling. Export uses the student's selected achievements and authored sections. Private grades, instructor notes, and national identifiers are omitted.

## Optional public portfolio

Portfolios remain private by default.

Students can:

- Preview the public view
- Enable sharing for selected sections
- Copy a revocable share link
- Disable sharing, which clears the token

Public responses send `X-Robots-Tag: noindex,nofollow` unless indexing is explicitly allowed. Public views omit student numbers, private grades, instructor notes, confidential submissions, and unrelated student records.

## Official policy preserved

This phase does not change passing thresholds, completion, certificate policy, result publication, or human-review requirements.
