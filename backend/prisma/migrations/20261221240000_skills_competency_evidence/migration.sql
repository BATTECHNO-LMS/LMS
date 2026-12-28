-- Configurable skills catalog, task/rubric evidence mappings,
-- documented competency rules, and reproducible competency snapshots.
-- Official training grades and 20/20/40/20 scoring are unchanged.

CREATE TABLE IF NOT EXISTS "field_training_skills" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(80) NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "name_ar" VARCHAR(255) NOT NULL,
  "name_en" VARCHAR(255) NOT NULL,
  "category" VARCHAR(80) NOT NULL,
  "description" TEXT,
  "description_ar" TEXT,
  "description_en" TEXT,
  "related_specialization_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "competency_levels" JSONB NOT NULL DEFAULT '["NOT_ASSESSED","DEVELOPING","DEMONSTRATED","PROFICIENT","ADVANCED"]'::jsonb,
  "related_skill_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "status" VARCHAR(20) NOT NULL DEFAULT 'active',
  "university_id" UUID,
  "created_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_skills_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_skills_code" ON "field_training_skills" ("code");
CREATE INDEX IF NOT EXISTS "idx_ft_skills_status" ON "field_training_skills" ("status");
CREATE INDEX IF NOT EXISTS "idx_ft_skills_category" ON "field_training_skills" ("category");
CREATE INDEX IF NOT EXISTS "idx_ft_skills_university" ON "field_training_skills" ("university_id");

CREATE TABLE IF NOT EXISTS "field_training_competency_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "skill_id" UUID,
  "calculation_version" VARCHAR(40) NOT NULL DEFAULT 'FT_COMPETENCY_V1',
  "formula_documented" TEXT NOT NULL,
  "demonstrated_min" DECIMAL(6, 2) NOT NULL DEFAULT 60,
  "proficient_min" DECIMAL(6, 2) NOT NULL DEFAULT 75,
  "advanced_min" DECIMAL(6, 2) NOT NULL DEFAULT 90,
  "demonstrated_independent" INTEGER NOT NULL DEFAULT 1,
  "proficient_independent" INTEGER NOT NULL DEFAULT 2,
  "advanced_independent" INTEGER NOT NULL DEFAULT 3,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_competency_rules_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ft_competency_rules_skill" ON "field_training_competency_rules" ("skill_id");

ALTER TABLE "field_training_competency_rules"
  DROP CONSTRAINT IF EXISTS "field_training_competency_rules_skill_id_fkey";
ALTER TABLE "field_training_competency_rules"
  ADD CONSTRAINT "field_training_competency_rules_skill_id_fkey"
  FOREIGN KEY ("skill_id") REFERENCES "field_training_skills"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

INSERT INTO "field_training_competency_rules" (
  "skill_id",
  "calculation_version",
  "formula_documented",
  "demonstrated_min",
  "proficient_min",
  "advanced_min",
  "demonstrated_independent",
  "proficient_independent",
  "advanced_independent",
  "is_active"
)
SELECT
  NULL,
  'FT_COMPETENCY_V1',
  'Weighted percent = sum(result_percent * evidence_weight) / sum(evidence_weight) over approved published evidence. One evidence item per task and criterion. Optional-task evidence is calculated separately. Proficient and advanced require multiple independent assessments under the default rules.',
  60, 75, 90, 1, 2, 3, true
WHERE NOT EXISTS (
  SELECT 1 FROM "field_training_competency_rules" WHERE "skill_id" IS NULL AND "is_active" = true
);

CREATE TABLE IF NOT EXISTS "field_training_task_skill_mappings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "task_id" UUID NOT NULL,
  "skill_id" UUID NOT NULL,
  "rubric_criterion_id" UUID,
  "relationship" VARCHAR(30) NOT NULL DEFAULT 'PRIMARY',
  "evidence_weight" DECIMAL(8, 2) NOT NULL DEFAULT 1,
  "expected_level" VARCHAR(30) NOT NULL DEFAULT 'DEMONSTRATED',
  "minimum_result" DECIMAL(6, 2) NOT NULL DEFAULT 60,
  "evidence_type" VARCHAR(30) NOT NULL DEFAULT 'TASK_SCORE',
  "required_independent_assessments" INTEGER NOT NULL DEFAULT 1,
  "status" VARCHAR(20) NOT NULL DEFAULT 'approved',
  "mapping_version" INTEGER NOT NULL DEFAULT 1,
  "approved_by_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_task_skill_mappings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ft_skill_mappings_task" ON "field_training_task_skill_mappings" ("task_id");
CREATE INDEX IF NOT EXISTS "idx_ft_skill_mappings_skill" ON "field_training_task_skill_mappings" ("skill_id");
CREATE INDEX IF NOT EXISTS "idx_ft_skill_mappings_status" ON "field_training_task_skill_mappings" ("status");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_skill_mapping_task_level"
  ON "field_training_task_skill_mappings" ("task_id", "skill_id")
  WHERE "rubric_criterion_id" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_skill_mapping_criterion"
  ON "field_training_task_skill_mappings" ("task_id", "skill_id", "rubric_criterion_id")
  WHERE "rubric_criterion_id" IS NOT NULL;

ALTER TABLE "field_training_task_skill_mappings"
  DROP CONSTRAINT IF EXISTS "field_training_task_skill_mappings_task_id_fkey";
ALTER TABLE "field_training_task_skill_mappings"
  ADD CONSTRAINT "field_training_task_skill_mappings_task_id_fkey"
  FOREIGN KEY ("task_id") REFERENCES "field_training_tasks"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_task_skill_mappings"
  DROP CONSTRAINT IF EXISTS "field_training_task_skill_mappings_skill_id_fkey";
ALTER TABLE "field_training_task_skill_mappings"
  ADD CONSTRAINT "field_training_task_skill_mappings_skill_id_fkey"
  FOREIGN KEY ("skill_id") REFERENCES "field_training_skills"("id")
  ON DELETE RESTRICT ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_competency_snapshots" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "student_id" UUID NOT NULL,
  "skill_id" UUID NOT NULL,
  "opportunity_id" UUID,
  "evidence_scope" VARCHAR(20) NOT NULL DEFAULT 'MANDATORY',
  "level" VARCHAR(30) NOT NULL,
  "percentage" DECIMAL(6, 2),
  "calculation_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "is_current" BOOLEAN NOT NULL DEFAULT true,
  "trigger_reason" VARCHAR(80),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_competency_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ft_competency_snapshots_student" ON "field_training_competency_snapshots" ("student_id", "is_current");
CREATE INDEX IF NOT EXISTS "idx_ft_competency_snapshots_skill" ON "field_training_competency_snapshots" ("skill_id");
CREATE INDEX IF NOT EXISTS "idx_ft_competency_snapshots_opportunity" ON "field_training_competency_snapshots" ("opportunity_id");

ALTER TABLE "field_training_competency_snapshots"
  DROP CONSTRAINT IF EXISTS "field_training_competency_snapshots_skill_id_fkey";
ALTER TABLE "field_training_competency_snapshots"
  ADD CONSTRAINT "field_training_competency_snapshots_skill_id_fkey"
  FOREIGN KEY ("skill_id") REFERENCES "field_training_skills"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
