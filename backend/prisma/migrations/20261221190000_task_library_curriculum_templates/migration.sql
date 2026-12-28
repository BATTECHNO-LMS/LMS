-- Additive task library, template versions, and curriculum metadata.
-- Existing opportunity tasks remain the published assignment instances.

ALTER TABLE "field_training_tasks"
  ADD COLUMN IF NOT EXISTS "is_published" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "library_template_version" INTEGER,
  ADD COLUMN IF NOT EXISTS "library_snapshot_json" JSONB;

CREATE INDEX IF NOT EXISTS "idx_field_training_tasks_published" ON "field_training_tasks" ("is_published");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_tasks_opportunity_library_template"
  ON "field_training_tasks" ("opportunity_id", "library_template_id")
  WHERE "library_template_id" IS NOT NULL;

ALTER TABLE "field_training_task_templates"
  ADD COLUMN IF NOT EXISTS "code" VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "tags" JSONB,
  ADD COLUMN IF NOT EXISTS "difficulty" VARCHAR(40),
  ADD COLUMN IF NOT EXISTS "current_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "instruction_file_id" UUID,
  ADD COLUMN IF NOT EXISTS "instruction_file_path" VARCHAR(500),
  ADD COLUMN IF NOT EXISTS "instruction_file_name" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "instruction_file_mime_type" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "instruction_file_size" INTEGER,
  ADD COLUMN IF NOT EXISTS "attachment_refs" JSONB,
  ADD COLUMN IF NOT EXISTS "submission_config" JSONB,
  ADD COLUMN IF NOT EXISTS "rubric_ref" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "model_answer_ref" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "applicable_specializations" JSONB;

CREATE UNIQUE INDEX IF NOT EXISTS "field_training_task_templates_code_key"
  ON "field_training_task_templates" ("code");

CREATE TABLE IF NOT EXISTS "field_training_task_library_categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(80) NOT NULL,
  "name_ar" VARCHAR(255) NOT NULL,
  "name_en" VARCHAR(255),
  "status" VARCHAR(20) NOT NULL DEFAULT 'active',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "field_training_task_library_categories_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "field_training_task_library_categories_code_key"
  ON "field_training_task_library_categories" ("code");

CREATE TABLE IF NOT EXISTS "field_training_task_template_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "template_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "snapshot_json" JSONB NOT NULL,
  "created_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "field_training_task_template_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ft_task_template_versions_template_fkey"
    FOREIGN KEY ("template_id") REFERENCES "field_training_task_templates"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_task_template_versions"
  ON "field_training_task_template_versions" ("template_id", "version_number");

ALTER TABLE "field_training_pathway_templates"
  ADD COLUMN IF NOT EXISTS "applicable_specializations" JSONB,
  ADD COLUMN IF NOT EXISTS "estimated_workload_hours" DECIMAL(8, 2),
  ADD COLUMN IF NOT EXISTS "final_project_requirements" TEXT,
  ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) NOT NULL DEFAULT 'draft';

ALTER TABLE "field_training_pathway_template_tasks"
  ADD COLUMN IF NOT EXISTS "group_name" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "requirement" "field_training_task_requirement",
  ADD COLUMN IF NOT EXISTS "suggested_due_offset_days" INTEGER,
  ADD COLUMN IF NOT EXISTS "prerequisite_template_id" UUID;

INSERT INTO "field_training_task_library_categories" ("code", "name_ar", "name_en", "sort_order")
VALUES
  ('PROFESSIONAL_DEVELOPMENT', 'التطوير المهني', 'Professional development', 10),
  ('FINAL_PROJECT', 'المشروع النهائي', 'Final project', 90)
ON CONFLICT ("code") DO NOTHING;
