# Phase 10 — Team-based assignments, collaboration, and integrated final projects

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

Phase 01–09 engines were re-verified before this phase. Official Field Training scoring remains Attendance 20 / POST 20 / Tasks 40 / Professional Behavior 20. PRE stays diagnostic.

## Canonical dependencies

Team projects attach to an existing Field Training opportunity. Publishing a project creates or reuses a linked `TEAM_ASSIGNMENT` task. Shared submissions upsert each active member’s existing task submission. Published independent evaluations write the combined score through the existing `reviewSubmission` workflow. Official task scoring still uses human-reviewed `manual_score` and `max_score`.

`required_for_completion` defaults to false so official completion policy is not changed by this phase.

## Team management

Authorized administrators and instructors can:

- Create a project with title, description, requirements, team-size bounds, supervisor, and owner-configurable team/individual weights
- Create teams and assign supervisors
- Assign eligible approved students
- Assign configurable project roles
- Record responsibilities
- Move or remove members
- Review composition against the configured team size
- Review membership history

Default roles include Full-Stack Developer, Frontend Developer, Backend Developer, Cybersecurity Engineer, AI Engineer, Computer Science Engineer, QA Engineer, and Project Coordinator. Administrators can add roles to the catalog. Role availability is not restricted by academic specialization.

Publishing requires every team to meet the configured minimum size.

## Project workspace

The workspace is part of Field Training. It shows title, description, requirements, members, responsibilities, milestones, deadlines, individual tasks, team tasks, shared submissions, repository references, attachments, progress, and instructor feedback.

Kanban columns are TODO, IN_PROGRESS, REVIEW, and DONE. Later milestones stay locked until earlier milestones complete.

Students see only their current team. Academic reviewers can read reports and workspaces and cannot mutate them.

## Team submissions

Authorized members can submit shared or assigned individual deliverables. Each submission stores:

- submitting student
- membership snapshot at submission time
- revision version
- current-revision flag
- notes, repository reference, and attachment name

Server-side `pg_advisory_xact_lock` plus a unique current submission prevent duplicate or conflicting current submissions. A second current submit returns 409 unless an explicit replacement is requested.

## Individual contribution assessment

Independent scores use assigned responsibilities, deliverables, verified contribution evidence, technical understanding, instructor evaluation, and optional rubric JSON. Commit counts may be recorded as context and are never used as contribution quality.

Combined score = team score × team weight + individual score × individual weight. Weights must be non-negative and sum to 1. Defaults are 0.4 team and 0.6 individual.

Publishing a student evaluation grades the linked Field Training submission with the combined score. The official 20/20/40/20 formula is unchanged.

## Membership changes

Leave and move keep historical membership rows and the original submission snapshots. A student who changes teams cannot open the previous team’s private submissions.

## Official policy preserved

This phase does not change passing thresholds, completion, certificate policy, result publication, or human-review requirements.
