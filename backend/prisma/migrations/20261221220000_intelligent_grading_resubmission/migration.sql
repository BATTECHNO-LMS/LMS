-- Extend grading modes and add durable evaluation jobs, proposed AI results,
-- and immutable submission-attempt history. Official grades still require
-- the existing human review publication path.

ALTER TYPE "field_training_task_grading_mode" ADD VALUE IF NOT EXISTS 'AUTOMATED';
ALTER TYPE "field_training_task_grading_mode" ADD VALUE IF NOT EXISTS 'HYBRID';
ALTER TYPE "field_training_task_grading_mode" ADD VALUE IF NOT EXISTS 'LIVE';

ALTER TABLE "field_training_tasks"
  ADD COLUMN IF NOT EXISTS "max_attempts" INTEGER,
  ADD COLUMN IF NOT EXISTS "unlimited_attempts" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "resubmission_deadline" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "passing_threshold" DECIMAL(8, 2),
  ADD COLUMN IF NOT EXISTS "grade_selection_policy" VARCHAR(30) NOT NULL DEFAULT 'LATEST';

CREATE TABLE IF NOT EXISTS "field_training_submission_attempts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "submission_id" UUID NOT NULL,
  "attempt_number" INTEGER NOT NULL,
  "snapshot_json" JSONB NOT NULL,
  "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_submission_attempts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_submission_attempts"
  ON "field_training_submission_attempts" ("submission_id", "attempt_number");

ALTER TABLE "field_training_submission_attempts"
  DROP CONSTRAINT IF EXISTS "field_training_submission_attempts_submission_id_fkey";
ALTER TABLE "field_training_submission_attempts"
  ADD CONSTRAINT "field_training_submission_attempts_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "field_training_task_submissions"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_evaluation_jobs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "submission_id" UUID NOT NULL,
  "attempt_number" INTEGER NOT NULL DEFAULT 1,
  "kind" VARCHAR(40) NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
  "idempotency_key" VARCHAR(120) NOT NULL,
  "retry_count" INTEGER NOT NULL DEFAULT 0,
  "max_retries" INTEGER NOT NULL DEFAULT 3,
  "review_required" BOOLEAN NOT NULL DEFAULT false,
  "error_code" VARCHAR(80),
  "error_message" VARCHAR(1000),
  "history_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "usage_json" JSONB,
  "result_json" JSONB,
  "requested_by_id" UUID,
  "cancelled_by_id" UUID,
  "started_at" TIMESTAMPTZ(6),
  "finished_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_evaluation_jobs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_evaluation_jobs_idempotency"
  ON "field_training_evaluation_jobs" ("idempotency_key");

CREATE INDEX IF NOT EXISTS "idx_ft_evaluation_jobs_status"
  ON "field_training_evaluation_jobs" ("status", "created_at");

ALTER TABLE "field_training_evaluation_jobs"
  DROP CONSTRAINT IF EXISTS "field_training_evaluation_jobs_submission_id_fkey";
ALTER TABLE "field_training_evaluation_jobs"
  ADD CONSTRAINT "field_training_evaluation_jobs_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "field_training_task_submissions"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_proposed_evaluations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "submission_id" UUID NOT NULL,
  "attempt_number" INTEGER NOT NULL DEFAULT 1,
  "job_id" UUID,
  "source" VARCHAR(40) NOT NULL,
  "status" VARCHAR(30) NOT NULL DEFAULT 'proposed',
  "result_json" JSONB NOT NULL,
  "proposed_score" DECIMAL(8, 2),
  "max_score" DECIMAL(8, 2),
  "official" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_proposed_evaluations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_proposed_evaluations"
  ON "field_training_proposed_evaluations" ("submission_id", "attempt_number", "source");

ALTER TABLE "field_training_proposed_evaluations"
  DROP CONSTRAINT IF EXISTS "field_training_proposed_evaluations_submission_id_fkey";
ALTER TABLE "field_training_proposed_evaluations"
  ADD CONSTRAINT "field_training_proposed_evaluations_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "field_training_task_submissions"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
