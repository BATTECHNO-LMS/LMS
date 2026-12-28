-- Extend existing academic rubrics and add field-training grading snapshots,
-- protected reference materials, and criterion-level grading drafts.

ALTER TABLE "rubric_criteria"
  ADD COLUMN IF NOT EXISTS "max_marks" DECIMAL(8, 2),
  ADD COLUMN IF NOT EXISTS "performance_levels" JSONB,
  ADD COLUMN IF NOT EXISTS "acceptance_conditions" TEXT,
  ADD COLUMN IF NOT EXISTS "required_evidence" TEXT,
  ADD COLUMN IF NOT EXISTS "is_mandatory" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "grader_instructions" TEXT,
  ADD COLUMN IF NOT EXISTS "student_visible" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "sort_order" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "field_training_tasks"
  ADD COLUMN IF NOT EXISTS "rubric_id" UUID,
  ADD COLUMN IF NOT EXISTS "rubric_version_id" UUID,
  ADD COLUMN IF NOT EXISTS "criteria_published" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "grade_scale" DECIMAL(8, 2) NOT NULL DEFAULT 100;

CREATE INDEX IF NOT EXISTS "idx_ft_tasks_rubric" ON "field_training_tasks" ("rubric_id");

ALTER TABLE "field_training_tasks"
  DROP CONSTRAINT IF EXISTS "field_training_tasks_rubric_id_fkey";
ALTER TABLE "field_training_tasks"
  ADD CONSTRAINT "field_training_tasks_rubric_id_fkey"
  FOREIGN KEY ("rubric_id") REFERENCES "rubrics"("id")
  ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_rubric_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "rubric_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "snapshot_json" JSONB NOT NULL,
  "created_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_rubric_versions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_rubric_versions"
  ON "field_training_rubric_versions" ("rubric_id", "version_number");

ALTER TABLE "field_training_rubric_versions"
  DROP CONSTRAINT IF EXISTS "field_training_rubric_versions_rubric_id_fkey";
ALTER TABLE "field_training_rubric_versions"
  ADD CONSTRAINT "field_training_rubric_versions_rubric_id_fkey"
  FOREIGN KEY ("rubric_id") REFERENCES "rubrics"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_tasks"
  DROP CONSTRAINT IF EXISTS "field_training_tasks_rubric_version_id_fkey";
ALTER TABLE "field_training_tasks"
  ADD CONSTRAINT "field_training_tasks_rubric_version_id_fkey"
  FOREIGN KEY ("rubric_version_id") REFERENCES "field_training_rubric_versions"("id")
  ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_task_reference_materials" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "task_id" UUID,
  "template_id" UUID,
  "kind" VARCHAR(40) NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "body_text" TEXT,
  "file_path" VARCHAR(500),
  "file_name" VARCHAR(255),
  "is_private" BOOLEAN NOT NULL DEFAULT true,
  "created_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_task_reference_materials_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ft_task_reference_task"
  ON "field_training_task_reference_materials" ("task_id");

ALTER TABLE "field_training_task_reference_materials"
  DROP CONSTRAINT IF EXISTS "field_training_task_reference_materials_task_id_fkey";
ALTER TABLE "field_training_task_reference_materials"
  ADD CONSTRAINT "field_training_task_reference_materials_task_id_fkey"
  FOREIGN KEY ("task_id") REFERENCES "field_training_tasks"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_submission_rubric_grades" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "submission_id" UUID NOT NULL,
  "rubric_version_id" UUID NOT NULL,
  "scores_json" JSONB NOT NULL,
  "normalized_score" DECIMAL(8, 2),
  "max_score" DECIMAL(8, 2) NOT NULL DEFAULT 100,
  "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
  "grader_id" UUID,
  "published_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_submission_rubric_grades_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_submission_rubric_grades"
  ON "field_training_submission_rubric_grades" ("submission_id");

ALTER TABLE "field_training_submission_rubric_grades"
  DROP CONSTRAINT IF EXISTS "field_training_submission_rubric_grades_submission_id_fkey";
ALTER TABLE "field_training_submission_rubric_grades"
  ADD CONSTRAINT "field_training_submission_rubric_grades_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "field_training_task_submissions"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_submission_rubric_grades"
  DROP CONSTRAINT IF EXISTS "field_training_submission_rubric_grades_rubric_version_id_fkey";
ALTER TABLE "field_training_submission_rubric_grades"
  ADD CONSTRAINT "field_training_submission_rubric_grades_rubric_version_id_fkey"
  FOREIGN KEY ("rubric_version_id") REFERENCES "field_training_rubric_versions"("id")
  ON DELETE RESTRICT ON UPDATE NO ACTION;
