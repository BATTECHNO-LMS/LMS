-- Additive, backward-compatible specialization-based Field Training task assignment.
-- Existing tasks default to ALL_SPECIALIZATIONS and keep is_required behavior.

DO $$ BEGIN
  CREATE TYPE "field_training_task_assignment_mode" AS ENUM ('ALL_SPECIALIZATIONS', 'SELECTED_SPECIALIZATIONS', 'SELECTED_STUDENTS');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "field_training_task_requirement" AS ENUM ('MANDATORY', 'OPTIONAL', 'NOT_APPLICABLE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "field_training_task_student_assignment_kind" AS ENUM ('MODE_ASSIGNMENT', 'ADMIN_OVERRIDE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "field_training_tasks"
  ADD COLUMN IF NOT EXISTS "assignment_mode" "field_training_task_assignment_mode" NOT NULL DEFAULT 'ALL_SPECIALIZATIONS',
  ADD COLUMN IF NOT EXISTS "category" VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "estimated_hours" DECIMAL(6, 2),
  ADD COLUMN IF NOT EXISTS "library_template_id" UUID,
  ADD COLUMN IF NOT EXISTS "unconfigured_specialization_policy" "field_training_task_requirement" NOT NULL DEFAULT 'NOT_APPLICABLE';

CREATE INDEX IF NOT EXISTS "idx_field_training_tasks_library_template" ON "field_training_tasks" ("library_template_id");
CREATE INDEX IF NOT EXISTS "idx_field_training_tasks_assignment_mode" ON "field_training_tasks" ("assignment_mode");

CREATE TABLE IF NOT EXISTS "field_training_specialization_groups" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(80) NOT NULL,
  "name_ar" VARCHAR(255) NOT NULL,
  "name_en" VARCHAR(255),
  "status" "specialty_status" NOT NULL DEFAULT 'active',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "field_training_specialization_groups_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "field_training_specialization_groups_code_key" ON "field_training_specialization_groups" ("code");
CREATE INDEX IF NOT EXISTS "idx_ft_spec_groups_status" ON "field_training_specialization_groups" ("status");

CREATE TABLE IF NOT EXISTS "field_training_specialization_group_members" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "group_id" UUID NOT NULL,
  "specialty_id" UUID,
  "university_specialty_id" UUID,
  "approved_by_id" UUID,
  "approved_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "field_training_specialization_group_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ft_spec_group_members_group_fkey" FOREIGN KEY ("group_id") REFERENCES "field_training_specialization_groups"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "ft_spec_group_members_specialty_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "ft_spec_group_members_uni_specialty_fkey" FOREIGN KEY ("university_specialty_id") REFERENCES "university_specialties"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_spec_group_members_uni_specialty" ON "field_training_specialization_group_members" ("university_specialty_id");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_spec_group_members_specialty" ON "field_training_specialization_group_members" ("specialty_id");
CREATE INDEX IF NOT EXISTS "idx_ft_spec_group_members_group" ON "field_training_specialization_group_members" ("group_id");

CREATE TABLE IF NOT EXISTS "field_training_task_templates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "category" VARCHAR(80),
  "assignment_mode" "field_training_task_assignment_mode" NOT NULL DEFAULT 'ALL_SPECIALIZATIONS',
  "is_required" BOOLEAN NOT NULL DEFAULT true,
  "is_final_task" BOOLEAN NOT NULL DEFAULT false,
  "grading_mode" "field_training_task_grading_mode" NOT NULL DEFAULT 'MANUAL',
  "ai_self_evaluation_prompt" TEXT,
  "estimated_hours" DECIMAL(6, 2),
  "suggested_sort_order" INTEGER NOT NULL DEFAULT 0,
  "assignment_json" JSONB,
  "created_by_id" UUID,
  "archived_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "field_training_task_templates_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_task_templates_category" ON "field_training_task_templates" ("category");
CREATE INDEX IF NOT EXISTS "idx_ft_task_templates_archived" ON "field_training_task_templates" ("archived_at");

DO $$ BEGIN
  ALTER TABLE "field_training_tasks"
    ADD CONSTRAINT "field_training_tasks_library_template_id_fkey"
    FOREIGN KEY ("library_template_id") REFERENCES "field_training_task_templates"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "field_training_task_specialization_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "task_id" UUID NOT NULL,
  "specialty_id" UUID,
  "university_specialty_id" UUID,
  "group_id" UUID,
  "requirement" "field_training_task_requirement" NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "field_training_task_specialization_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ft_task_spec_rules_task_fkey" FOREIGN KEY ("task_id") REFERENCES "field_training_tasks"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "ft_task_spec_rules_specialty_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "ft_task_spec_rules_uni_specialty_fkey" FOREIGN KEY ("university_specialty_id") REFERENCES "university_specialties"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "ft_task_spec_rules_group_fkey" FOREIGN KEY ("group_id") REFERENCES "field_training_specialization_groups"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_task_spec_rules_specialty" ON "field_training_task_specialization_rules" ("task_id", "specialty_id");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_task_spec_rules_uni_specialty" ON "field_training_task_specialization_rules" ("task_id", "university_specialty_id");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_task_spec_rules_group" ON "field_training_task_specialization_rules" ("task_id", "group_id");
CREATE INDEX IF NOT EXISTS "idx_ft_task_spec_rules_task" ON "field_training_task_specialization_rules" ("task_id");

CREATE TABLE IF NOT EXISTS "field_training_task_student_assignments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "task_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "application_id" UUID,
  "requirement" "field_training_task_requirement" NOT NULL,
  "kind" "field_training_task_student_assignment_kind" NOT NULL DEFAULT 'MODE_ASSIGNMENT',
  "reason" VARCHAR(1000),
  "assigned_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "field_training_task_student_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ft_task_student_assignments_task_fkey" FOREIGN KEY ("task_id") REFERENCES "field_training_tasks"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "ft_task_student_assignments_student_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_task_student_assignments" ON "field_training_task_student_assignments" ("task_id", "student_id");
CREATE INDEX IF NOT EXISTS "idx_ft_task_student_assignments_student" ON "field_training_task_student_assignments" ("student_id");

CREATE TABLE IF NOT EXISTS "field_training_task_assignment_history" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "task_id" UUID NOT NULL,
  "actor_id" UUID,
  "reason" VARCHAR(1000),
  "before_json" JSONB,
  "after_json" JSONB,
  "impact_json" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "field_training_task_assignment_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ft_task_assignment_history_task_fkey" FOREIGN KEY ("task_id") REFERENCES "field_training_tasks"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE INDEX IF NOT EXISTS "idx_ft_task_assignment_history_task" ON "field_training_task_assignment_history" ("task_id", "created_at");

CREATE TABLE IF NOT EXISTS "field_training_pathway_templates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "created_by_id" UUID,
  "archived_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "field_training_pathway_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "field_training_pathway_template_tasks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "pathway_id" UUID NOT NULL,
  "template_id" UUID NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "field_training_pathway_template_tasks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ft_pathway_template_tasks_pathway_fkey" FOREIGN KEY ("pathway_id") REFERENCES "field_training_pathway_templates"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "ft_pathway_template_tasks_template_fkey" FOREIGN KEY ("template_id") REFERENCES "field_training_task_templates"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_pathway_template_tasks" ON "field_training_pathway_template_tasks" ("pathway_id", "template_id");
CREATE INDEX IF NOT EXISTS "idx_ft_pathway_template_tasks_sort" ON "field_training_pathway_template_tasks" ("pathway_id", "sort_order");

CREATE TABLE IF NOT EXISTS "field_training_pathway_applications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "pathway_id" UUID NOT NULL,
  "opportunity_id" UUID NOT NULL,
  "applied_by_id" UUID,
  "preview_json" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "field_training_pathway_applications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ft_pathway_applications_pathway_fkey" FOREIGN KEY ("pathway_id") REFERENCES "field_training_pathway_templates"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "ft_pathway_applications_opp_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "field_training_opportunities"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE INDEX IF NOT EXISTS "idx_ft_pathway_applications_opp" ON "field_training_pathway_applications" ("opportunity_id");
