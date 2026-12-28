# Phase 04 — Intelligent learning paths, milestones, and prerequisites

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

Opportunity tasks remain the published assignment instances. Learning paths organize those tasks; they do not replace the task or submission models.

## Phase 01–03 dependencies

Phase 01 assignment modes, Phase 02 library snapshots, and Phase 03 typed submissions remain in force. Their unit tests were re-run and passed before and after this phase.

## Learning path builder

Authorized administrators and instructors can organize opportunity tasks into configurable stages and milestones.

Each stage stores Arabic and English titles, description, estimated workload, milestone flag, milestone condition, optional release time, and ordered tasks.

Illustrative stage names are offered as optional presets. They are not created automatically.

Ordering supports drag-and-drop and explicit move-up / move-down controls.

## Progression modes

- `ALL_AVAILABLE`
- `SEQUENTIAL`
- `PREREQUISITE`
- `SCHEDULED`
- `INSTRUCTOR_RELEASE`

Opportunities without a published path keep `ALL_AVAILABLE` behavior. Draft paths do not lock students. Existing legacy tasks that are not placed in a published locking path stay available.

## Prerequisite engine

Tasks may depend on another task or on a stage or milestone.

Conditions:

- Submission
- Successful passing, using the existing accepted evaluation states `approved` and `graded`
- Published evaluation
- Milestone completion

Publication validates the full graph. Circular dependencies, self-dependencies, later-stage sequential prerequisites, and prerequisites unavailable to a student who can see the dependent task are rejected.

## Student journey

The student task tab shows current stage, completed stages, upcoming milestones, mandatory progress, optional opportunities, locked tasks with exact prerequisites, upcoming deadlines, and a recommended next task.

Recommendations use deterministic rules: first unlocked incomplete mandatory task by stage order, due date, and title. If only optional work remains, the recommendation is labeled optional.

## Administration

Authorized users can inspect progression, delayed milestones, prerequisite blockers, and completion forecasts. Forecasts state their assumptions.

Overrides require a reason and are written to path history. Existing submissions and grades are not rewritten.

Server-side draft, submit, and AI self-evaluation authorization enforce published locks.
