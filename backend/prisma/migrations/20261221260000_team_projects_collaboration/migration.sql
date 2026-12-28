-- Multidisciplinary team projects, membership history, shared submissions,
-- and independent contribution assessment. Official FT scoring is unchanged.

CREATE TABLE IF NOT EXISTS "field_training_project_roles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(60) NOT NULL,
  "name_en" VARCHAR(160) NOT NULL,
  "name_ar" VARCHAR(160) NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_project_roles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_project_roles_code" ON "field_training_project_roles" ("code");

INSERT INTO "field_training_project_roles" ("code", "name_en", "name_ar")
SELECT seed.code, seed.name_en, seed.name_ar
FROM (VALUES
  ('FULL_STACK_DEVELOPER', 'Full-Stack Developer', 'مطور متكامل'),
  ('FRONTEND_DEVELOPER', 'Frontend Developer', 'مطور واجهات'),
  ('BACKEND_DEVELOPER', 'Backend Developer', 'مطور خلفية'),
  ('CYBERSECURITY_ENGINEER', 'Cybersecurity Engineer', 'مهندس أمن سيبراني'),
  ('AI_ENGINEER', 'AI Engineer', 'مهندس ذكاء اصطناعي'),
  ('COMPUTER_SCIENCE_ENGINEER', 'Computer Science Engineer', 'مهندس علوم حاسوب'),
  ('QA_ENGINEER', 'QA Engineer', 'مهندس ضمان جودة'),
  ('PROJECT_COORDINATOR', 'Project Coordinator', 'منسق مشروع')
) AS seed(code, name_en, name_ar)
WHERE NOT EXISTS (
  SELECT 1 FROM "field_training_project_roles" existing WHERE existing.code = seed.code
);

CREATE TABLE IF NOT EXISTS "field_training_team_projects" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "opportunity_id" UUID NOT NULL,
  "linked_task_id" UUID,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "requirements" TEXT,
  "min_team_size" INTEGER NOT NULL DEFAULT 2,
  "max_team_size" INTEGER NOT NULL DEFAULT 6,
  "team_score_weight" DECIMAL(5, 4) NOT NULL DEFAULT 0.4000,
  "individual_score_weight" DECIMAL(5, 4) NOT NULL DEFAULT 0.6000,
  "required_for_completion" BOOLEAN NOT NULL DEFAULT false,
  "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
  "supervisor_id" UUID,
  "created_by_id" UUID,
  "published_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_team_projects_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_team_projects_opportunity" ON "field_training_team_projects" ("opportunity_id", "status");

CREATE TABLE IF NOT EXISTS "field_training_project_teams" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "supervisor_id" UUID,
  "status" VARCHAR(20) NOT NULL DEFAULT 'active',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_project_teams_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_project_teams_project" ON "field_training_project_teams" ("project_id");

CREATE TABLE IF NOT EXISTS "field_training_project_team_members" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "team_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "application_id" UUID NOT NULL,
  "role_code" VARCHAR(60) NOT NULL,
  "responsibilities" TEXT,
  "status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  "joined_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "left_at" TIMESTAMPTZ(6),
  CONSTRAINT "field_training_project_team_members_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_project_active_member"
  ON "field_training_project_team_members" ("project_id", "student_id")
  WHERE "status" = 'ACTIVE';
CREATE INDEX IF NOT EXISTS "idx_ft_project_members_team" ON "field_training_project_team_members" ("team_id", "status");

CREATE TABLE IF NOT EXISTS "field_training_project_membership_history" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "from_team_id" UUID,
  "to_team_id" UUID,
  "action" VARCHAR(40) NOT NULL,
  "role_code" VARCHAR(60),
  "actor_user_id" UUID NOT NULL,
  "note" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_project_membership_history_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_project_membership_history" ON "field_training_project_membership_history" ("project_id", "student_id", "created_at");

CREATE TABLE IF NOT EXISTS "field_training_project_milestones" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "due_date" DATE,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "status" VARCHAR(20) NOT NULL DEFAULT 'LOCKED',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_project_milestones_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_project_milestones_project" ON "field_training_project_milestones" ("project_id", "sort_order");

CREATE TABLE IF NOT EXISTS "field_training_project_tasks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "team_id" UUID,
  "milestone_id" UUID,
  "assigned_student_id" UUID,
  "scope" VARCHAR(20) NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "due_date" DATE,
  "kanban_status" VARCHAR(20) NOT NULL DEFAULT 'TODO',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_project_tasks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_project_tasks_project" ON "field_training_project_tasks" ("project_id", "scope");

CREATE TABLE IF NOT EXISTS "field_training_project_submissions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "team_id" UUID NOT NULL,
  "project_task_id" UUID NOT NULL,
  "submitted_by_id" UUID NOT NULL,
  "membership_snapshot_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "payload_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "notes" TEXT,
  "repository_url" VARCHAR(2000),
  "attachment_name" VARCHAR(255),
  "version" INTEGER NOT NULL DEFAULT 1,
  "is_current" BOOLEAN NOT NULL DEFAULT true,
  "status" VARCHAR(20) NOT NULL DEFAULT 'submitted',
  "idempotency_key" VARCHAR(80),
  "instructor_feedback" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_project_submissions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_project_current_submission"
  ON "field_training_project_submissions" ("team_id", "project_task_id")
  WHERE "is_current" = true;
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_project_submission_idempotency"
  ON "field_training_project_submissions" ("idempotency_key")
  WHERE "idempotency_key" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_ft_project_submissions_team" ON "field_training_project_submissions" ("team_id", "project_task_id", "version");

CREATE TABLE IF NOT EXISTS "field_training_project_evaluations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "team_id" UUID NOT NULL,
  "student_id" UUID,
  "team_score" DECIMAL(6, 2),
  "individual_score" DECIMAL(6, 2),
  "combined_score" DECIMAL(6, 2),
  "responsibilities_score" DECIMAL(6, 2),
  "deliverables_score" DECIMAL(6, 2),
  "technical_understanding_score" DECIMAL(6, 2),
  "instructor_evaluation_score" DECIMAL(6, 2),
  "contribution_evidence" TEXT,
  "rubric_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "commit_count_recorded" INTEGER,
  "commit_count_used_as_quality" BOOLEAN NOT NULL DEFAULT false,
  "published" BOOLEAN NOT NULL DEFAULT false,
  "published_at" TIMESTAMPTZ(6),
  "instructor_feedback" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_project_evaluations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_project_team_evaluation"
  ON "field_training_project_evaluations" ("team_id")
  WHERE "student_id" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_project_student_evaluation"
  ON "field_training_project_evaluations" ("team_id", "student_id")
  WHERE "student_id" IS NOT NULL;

ALTER TABLE "field_training_project_teams"
  DROP CONSTRAINT IF EXISTS "field_training_project_teams_project_id_fkey";
ALTER TABLE "field_training_project_teams"
  ADD CONSTRAINT "field_training_project_teams_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "field_training_team_projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_project_team_members"
  DROP CONSTRAINT IF EXISTS "field_training_project_team_members_team_id_fkey";
ALTER TABLE "field_training_project_team_members"
  ADD CONSTRAINT "field_training_project_team_members_team_id_fkey"
  FOREIGN KEY ("team_id") REFERENCES "field_training_project_teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_project_milestones"
  DROP CONSTRAINT IF EXISTS "field_training_project_milestones_project_id_fkey";
ALTER TABLE "field_training_project_milestones"
  ADD CONSTRAINT "field_training_project_milestones_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "field_training_team_projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_project_tasks"
  DROP CONSTRAINT IF EXISTS "field_training_project_tasks_project_id_fkey";
ALTER TABLE "field_training_project_tasks"
  ADD CONSTRAINT "field_training_project_tasks_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "field_training_team_projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_project_submissions"
  DROP CONSTRAINT IF EXISTS "field_training_project_submissions_project_id_fkey";
ALTER TABLE "field_training_project_submissions"
  ADD CONSTRAINT "field_training_project_submissions_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "field_training_team_projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_project_evaluations"
  DROP CONSTRAINT IF EXISTS "field_training_project_evaluations_project_id_fkey";
ALTER TABLE "field_training_project_evaluations"
  ADD CONSTRAINT "field_training_project_evaluations_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "field_training_team_projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_project_membership_history"
  DROP CONSTRAINT IF EXISTS "field_training_project_membership_history_project_id_fkey";
ALTER TABLE "field_training_project_membership_history"
  ADD CONSTRAINT "field_training_project_membership_history_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "field_training_team_projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
