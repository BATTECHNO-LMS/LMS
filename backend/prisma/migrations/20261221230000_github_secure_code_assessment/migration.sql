-- GitHub revision tracking, instructor code-assessment configuration,
-- and isolation-gated execution jobs. Official grades still require human review.
-- Private test cases are stored separately from student-visible task payloads.

CREATE TABLE IF NOT EXISTS "field_training_code_assessment_configs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "task_id" UUID NOT NULL,
  "language" VARCHAR(80) NOT NULL,
  "runtime" VARCHAR(80) NOT NULL,
  "required_files" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "require_readme" BOOLEAN NOT NULL DEFAULT true,
  "build_requirements" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "public_tests" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "private_tests" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "execution_limits" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "rubric_mapping" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_code_assessment_configs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_code_assessment_task"
  ON "field_training_code_assessment_configs" ("task_id");

ALTER TABLE "field_training_code_assessment_configs"
  DROP CONSTRAINT IF EXISTS "field_training_code_assessment_configs_task_id_fkey";
ALTER TABLE "field_training_code_assessment_configs"
  ADD CONSTRAINT "field_training_code_assessment_configs_task_id_fkey"
  FOREIGN KEY ("task_id") REFERENCES "field_training_tasks"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_github_revisions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "submission_id" UUID NOT NULL,
  "attempt_number" INTEGER NOT NULL DEFAULT 1,
  "repository_url" VARCHAR(2000) NOT NULL,
  "owner" VARCHAR(120) NOT NULL,
  "repo" VARCHAR(120) NOT NULL,
  "branch" VARCHAR(200),
  "submitted_commit" VARCHAR(64) NOT NULL,
  "frozen_commit" VARCHAR(64) NOT NULL,
  "project_description" TEXT,
  "setup_instructions" TEXT,
  "supporting_documentation" TEXT,
  "verification_status" VARCHAR(40) NOT NULL DEFAULT 'unverified',
  "verification_json" JSONB,
  "verified_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_github_revisions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_github_revisions_attempt"
  ON "field_training_github_revisions" ("submission_id", "attempt_number");
CREATE INDEX IF NOT EXISTS "idx_ft_github_revisions_submission"
  ON "field_training_github_revisions" ("submission_id");
CREATE INDEX IF NOT EXISTS "idx_ft_github_revisions_frozen"
  ON "field_training_github_revisions" ("frozen_commit");

ALTER TABLE "field_training_github_revisions"
  DROP CONSTRAINT IF EXISTS "field_training_github_revisions_submission_id_fkey";
ALTER TABLE "field_training_github_revisions"
  ADD CONSTRAINT "field_training_github_revisions_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "field_training_task_submissions"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_code_execution_jobs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "submission_id" UUID NOT NULL,
  "revision_id" UUID,
  "frozen_commit" VARCHAR(64),
  "status" VARCHAR(40) NOT NULL DEFAULT 'blocked',
  "executed" BOOLEAN NOT NULL DEFAULT false,
  "isolation_json" JSONB,
  "result_json" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_code_execution_jobs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ft_code_execution_jobs_submission"
  ON "field_training_code_execution_jobs" ("submission_id");

ALTER TABLE "field_training_code_execution_jobs"
  DROP CONSTRAINT IF EXISTS "field_training_code_execution_jobs_submission_id_fkey";
ALTER TABLE "field_training_code_execution_jobs"
  ADD CONSTRAINT "field_training_code_execution_jobs_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "field_training_task_submissions"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_code_execution_jobs"
  DROP CONSTRAINT IF EXISTS "field_training_code_execution_jobs_revision_id_fkey";
ALTER TABLE "field_training_code_execution_jobs"
  ADD CONSTRAINT "field_training_code_execution_jobs_revision_id_fkey"
  FOREIGN KEY ("revision_id") REFERENCES "field_training_github_revisions"("id")
  ON DELETE SET NULL ON UPDATE NO ACTION;
