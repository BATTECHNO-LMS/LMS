-- Additive multi-type assignment and flexible submission fields.
-- Legacy tasks keep null task_type and continue using the previous file/notes/url contract.

ALTER TABLE "field_training_tasks"
  ADD COLUMN IF NOT EXISTS "task_type" VARCHAR(40),
  ADD COLUMN IF NOT EXISTS "submission_config" JSONB,
  ADD COLUMN IF NOT EXISTS "linked_assessment_id" UUID;

ALTER TABLE "field_training_task_templates"
  ADD COLUMN IF NOT EXISTS "task_type" VARCHAR(40);

ALTER TABLE "field_training_task_submissions"
  ADD COLUMN IF NOT EXISTS "submission_payload" JSONB,
  ADD COLUMN IF NOT EXISTS "receipt_code" VARCHAR(40),
  ADD COLUMN IF NOT EXISTS "idempotency_key" VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "is_draft" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "draft_saved_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "submitted_file_history" JSONB;

CREATE INDEX IF NOT EXISTS "idx_ft_tasks_task_type" ON "field_training_tasks" ("task_type");
CREATE INDEX IF NOT EXISTS "idx_ft_tasks_linked_assessment" ON "field_training_tasks" ("linked_assessment_id");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_submission_idempotency"
  ON "field_training_task_submissions" ("task_id", "student_id", "idempotency_key")
  WHERE "idempotency_key" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "field_training_task_submissions_receipt_code_key"
  ON "field_training_task_submissions" ("receipt_code")
  WHERE "receipt_code" IS NOT NULL;
