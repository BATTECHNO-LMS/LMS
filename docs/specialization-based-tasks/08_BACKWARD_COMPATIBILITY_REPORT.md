# Backward compatibility report

## Migration

Additive migration `20261221180000_specialization_based_task_assignment` adds enums, columns, and assignment tables. Existing task IDs, attachments, deadlines, submissions, and grades are preserved.

Default for existing tasks:

- `assignment_mode = ALL_SPECIALIZATIONS`
- `is_required = true` remains mandatory
- `is_required = false` remains optional

Legacy unit coverage confirms this behavior.

## Historical records

Assignment changes do not delete submissions. Integration test created a cyber submission, changed the specialization rule to `NOT_APPLICABLE`, and confirmed the original file name remained.

Completed historical training overlays are not recalculated by this feature. Official result still prefers an approved overlay when one exists.

## What was not done

- Production Neon was not migrated.
- Existing majors were not renamed.
- No automatic text-based specialty classification was added.
- V2 under `D:\LMS\eprojecto-v2` was not modified.
