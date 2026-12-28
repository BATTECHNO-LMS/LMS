-- Configurable opportunity learning paths, stages, prerequisites, releases, and overrides.
-- Legacy opportunities have no published path and keep all applicable tasks available.

CREATE TABLE IF NOT EXISTS "field_training_learning_paths" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "opportunity_id" UUID NOT NULL,
  "progression_mode" VARCHAR(40) NOT NULL DEFAULT 'ALL_AVAILABLE',
  "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
  "sequential_condition" VARCHAR(40) NOT NULL DEFAULT 'SUBMISSION',
  "published_at" TIMESTAMPTZ(6),
  "created_by_id" UUID,
  "updated_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_learning_paths_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_learning_paths_opportunity"
  ON "field_training_learning_paths" ("opportunity_id");

ALTER TABLE "field_training_learning_paths"
  DROP CONSTRAINT IF EXISTS "field_training_learning_paths_opportunity_id_fkey";
ALTER TABLE "field_training_learning_paths"
  ADD CONSTRAINT "field_training_learning_paths_opportunity_id_fkey"
  FOREIGN KEY ("opportunity_id") REFERENCES "field_training_opportunities"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_learning_path_stages" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "path_id" UUID NOT NULL,
  "code" VARCHAR(80),
  "title_ar" VARCHAR(255) NOT NULL,
  "title_en" VARCHAR(255),
  "description" TEXT,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "estimated_hours" DECIMAL(8, 2),
  "is_milestone" BOOLEAN NOT NULL DEFAULT false,
  "milestone_condition" VARCHAR(40) NOT NULL DEFAULT 'PUBLISHED_EVALUATION',
  "release_at" TIMESTAMPTZ(6),
  "instructor_released" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_learning_path_stages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ft_learning_path_stages_path"
  ON "field_training_learning_path_stages" ("path_id", "sort_order");

ALTER TABLE "field_training_learning_path_stages"
  DROP CONSTRAINT IF EXISTS "field_training_learning_path_stages_path_id_fkey";
ALTER TABLE "field_training_learning_path_stages"
  ADD CONSTRAINT "field_training_learning_path_stages_path_id_fkey"
  FOREIGN KEY ("path_id") REFERENCES "field_training_learning_paths"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_learning_path_stage_tasks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "path_id" UUID NOT NULL,
  "stage_id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "release_at" TIMESTAMPTZ(6),
  "instructor_released" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "field_training_learning_path_stage_tasks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_learning_path_stage_tasks_task"
  ON "field_training_learning_path_stage_tasks" ("path_id", "task_id");
CREATE INDEX IF NOT EXISTS "idx_ft_learning_path_stage_tasks_stage"
  ON "field_training_learning_path_stage_tasks" ("stage_id", "sort_order");

ALTER TABLE "field_training_learning_path_stage_tasks"
  DROP CONSTRAINT IF EXISTS "field_training_learning_path_stage_tasks_path_id_fkey";
ALTER TABLE "field_training_learning_path_stage_tasks"
  ADD CONSTRAINT "field_training_learning_path_stage_tasks_path_id_fkey"
  FOREIGN KEY ("path_id") REFERENCES "field_training_learning_paths"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_learning_path_stage_tasks"
  DROP CONSTRAINT IF EXISTS "field_training_learning_path_stage_tasks_stage_id_fkey";
ALTER TABLE "field_training_learning_path_stage_tasks"
  ADD CONSTRAINT "field_training_learning_path_stage_tasks_stage_id_fkey"
  FOREIGN KEY ("stage_id") REFERENCES "field_training_learning_path_stages"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_learning_path_stage_tasks"
  DROP CONSTRAINT IF EXISTS "field_training_learning_path_stage_tasks_task_id_fkey";
ALTER TABLE "field_training_learning_path_stage_tasks"
  ADD CONSTRAINT "field_training_learning_path_stage_tasks_task_id_fkey"
  FOREIGN KEY ("task_id") REFERENCES "field_training_tasks"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_task_prerequisites" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "path_id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "prerequisite_task_id" UUID,
  "prerequisite_stage_id" UUID,
  "condition" VARCHAR(40) NOT NULL DEFAULT 'SUBMISSION',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_task_prerequisites_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ft_task_prerequisites_target_chk" CHECK (
    ("prerequisite_task_id" IS NOT NULL AND "prerequisite_stage_id" IS NULL)
    OR ("prerequisite_task_id" IS NULL AND "prerequisite_stage_id" IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_task_prerequisites_task"
  ON "field_training_task_prerequisites" ("task_id", "prerequisite_task_id")
  WHERE "prerequisite_task_id" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_task_prerequisites_stage"
  ON "field_training_task_prerequisites" ("task_id", "prerequisite_stage_id")
  WHERE "prerequisite_stage_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_ft_task_prerequisites_path"
  ON "field_training_task_prerequisites" ("path_id");

ALTER TABLE "field_training_task_prerequisites"
  DROP CONSTRAINT IF EXISTS "field_training_task_prerequisites_path_id_fkey";
ALTER TABLE "field_training_task_prerequisites"
  ADD CONSTRAINT "field_training_task_prerequisites_path_id_fkey"
  FOREIGN KEY ("path_id") REFERENCES "field_training_learning_paths"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_task_prerequisites"
  DROP CONSTRAINT IF EXISTS "field_training_task_prerequisites_task_id_fkey";
ALTER TABLE "field_training_task_prerequisites"
  ADD CONSTRAINT "field_training_task_prerequisites_task_id_fkey"
  FOREIGN KEY ("task_id") REFERENCES "field_training_tasks"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_task_prerequisites"
  DROP CONSTRAINT IF EXISTS "field_training_task_prerequisites_prerequisite_task_id_fkey";
ALTER TABLE "field_training_task_prerequisites"
  ADD CONSTRAINT "field_training_task_prerequisites_prerequisite_task_id_fkey"
  FOREIGN KEY ("prerequisite_task_id") REFERENCES "field_training_tasks"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_task_prerequisites"
  DROP CONSTRAINT IF EXISTS "field_training_task_prerequisites_prerequisite_stage_id_fkey";
ALTER TABLE "field_training_task_prerequisites"
  ADD CONSTRAINT "field_training_task_prerequisites_prerequisite_stage_id_fkey"
  FOREIGN KEY ("prerequisite_stage_id") REFERENCES "field_training_learning_path_stages"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_learning_path_overrides" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "path_id" UUID NOT NULL,
  "opportunity_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "task_id" UUID,
  "stage_id" UUID,
  "action" VARCHAR(40) NOT NULL DEFAULT 'UNLOCK',
  "reason" VARCHAR(1000) NOT NULL,
  "actor_id" UUID,
  "revoked_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_learning_path_overrides_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ft_learning_path_overrides_student"
  ON "field_training_learning_path_overrides" ("opportunity_id", "student_id");

ALTER TABLE "field_training_learning_path_overrides"
  DROP CONSTRAINT IF EXISTS "field_training_learning_path_overrides_path_id_fkey";
ALTER TABLE "field_training_learning_path_overrides"
  ADD CONSTRAINT "field_training_learning_path_overrides_path_id_fkey"
  FOREIGN KEY ("path_id") REFERENCES "field_training_learning_paths"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_learning_path_history" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "path_id" UUID NOT NULL,
  "opportunity_id" UUID NOT NULL,
  "actor_id" UUID,
  "action" VARCHAR(40) NOT NULL,
  "reason" VARCHAR(1000),
  "before_json" JSONB,
  "after_json" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_learning_path_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ft_learning_path_history_path"
  ON "field_training_learning_path_history" ("path_id", "created_at");

ALTER TABLE "field_training_learning_path_history"
  DROP CONSTRAINT IF EXISTS "field_training_learning_path_history_path_id_fkey";
ALTER TABLE "field_training_learning_path_history"
  ADD CONSTRAINT "field_training_learning_path_history_path_id_fkey"
  FOREIGN KEY ("path_id") REFERENCES "field_training_learning_paths"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
