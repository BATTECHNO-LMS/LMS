# 05 — CMS and Admission Migrations

## CMS, announcements, and popups

Production uses `managed_popups.cta_label`, `announcement_targets.specialization_id`, and the `announcement_channel_code` enum. Commit `fd19792` added Prisma aliases that pointed at `cta_label_ar`, `specialty_id`, and `announcement_channel_type`, which do not exist in production. The deployed application therefore fails on popup endpoints.

The aliases were removed from `backend/prisma/schema.prisma`. `20261228100000_cms_canonical_schema` brings fresh-install databases to the same shape:

- Adds `cta_label` and `specialization_id` and copies legacy values into them.
- Creates `announcement_channel_code` and converts `channel_code` to it.
- Moves the channel uniqueness and lookup indexes to `channel_code`.
- Adds four `announcement_target_type` values where missing.
- Converts target identifier arrays to `text[]`.
- Widens CMS URL columns to 1000 characters.

Legacy columns are kept. No applied historical migration was edited.

Production CMS records at preflight: announcements 0, channels 0, targets 0, managed popups 4, user guides 3, guide steps 19, help articles 41, help categories 12.

`20261228110000_notification_engine_tables` creates the notification engine objects that fresh installs lack and widens `notification_templates.action_url_template` and `notification_digests.status`.

Editing an announcement with multiple or specialized targets now preserves those targets. Icon-only actions on the announcement and popup pages have accessible labels.

## Admission and scheduling

The proposal in `backend/prisma/migrations_proposed/20260302_training_admission_scheduling` was reviewed and converted into `20261228120000_training_admission_scheduling`. The proposal is marked superseded.

Created tables: `admission_campaigns`, `admission_pathways`, `admission_schools`, `admission_rooms`, `admission_trainer_profiles`, `admission_training_groups`, `admission_applications`, `admission_application_events`, `admission_group_assignments`, `admission_seat_reservations`, `admission_waitlist_entries`, `admission_sessions`, `admission_reschedule_requests`, `admission_reference_counters`.

The migration is additive and does not alter existing tables. Six default pathways are seeded. No campaign is created, so public intake stays closed until an administrator publishes one.

### Workflow

- Public six-step application at `/training-application` with server-side validation, duplicate prevention, and token-based tracking.
- Administration at `/admin/training-admission` with overview, applications, campaigns, pathways, institutions, groups, scheduling, calendar, trainers, rooms, waitlists, and reports.
- Seat reservations use row locks and expire lazily. A check constraint prevents overbooking.
- Applicants confirm or decline a proposed schedule from the student dashboard, the Field Training page, or the trainee dashboard. Ownership requires a linked account or a verified matching email.
- Administration is limited to super admins because admission data is a single platform-wide pool.
- Applications reference existing university identifiers. Existing academic directory records are unchanged.
- Confirmed applications are not enrolled automatically into Field Training or courses. Enrollment continues through the existing workflows.

## Verification

- `contentCms.integration.test.js`: 3 passed.
- `trainingAdmission.integration.test.js`: 4 passed.
- Browser admission flow: 13 of 13 steps passed, from campaign setup through a mobile public submission, review, scheduling, applicant confirmation, and reports.
- Browser CMS checks covered popup and announcement workflows and nine content-hub pages.
