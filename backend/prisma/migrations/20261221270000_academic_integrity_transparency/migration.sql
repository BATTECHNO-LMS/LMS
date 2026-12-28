-- Field Training academic integrity: AI declarations, local similarity indicators,
-- student evidence, and human review. Automated indicators never change grades.

CREATE TABLE IF NOT EXISTS "field_training_integrity_policies" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "task_id" UUID NOT NULL,
  "opportunity_id" UUID NOT NULL,
  "require_ai_declaration" BOOLEAN NOT NULL DEFAULT false,
  "ai_use_policy" VARCHAR(40) NOT NULL DEFAULT 'ALLOWED_WITH_DECLARATION',
  "explicit_penalty_requires_human_review" BOOLEAN NOT NULL DEFAULT true,
  "starter_code" TEXT,
  "approved_template" TEXT,
  "assignment_instructions" TEXT,
  "reference_material" TEXT,
  "common_patterns_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "similarity_review_threshold" DECIMAL(5, 4) NOT NULL DEFAULT 0.7500,
  "allow_generated_questions" BOOLEAN NOT NULL DEFAULT true,
  "created_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_integrity_policies_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_integrity_policies_task" ON "field_training_integrity_policies" ("task_id");

CREATE TABLE IF NOT EXISTS "field_training_ai_declarations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "submission_id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "tools_used" TEXT,
  "purpose" TEXT,
  "sections_assisted" TEXT,
  "verification_performed" TEXT,
  "own_contribution" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_ai_declarations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_ai_declarations_submission" ON "field_training_ai_declarations" ("submission_id");

CREATE TABLE IF NOT EXISTS "field_training_integrity_evidence" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "submission_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "development_history" TEXT,
  "source_references" TEXT,
  "implementation_explanation" TEXT,
  "design_decisions" TEXT,
  "screenshot_names" TEXT,
  "repository_revision" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_integrity_evidence_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_integrity_evidence_submission" ON "field_training_integrity_evidence" ("submission_id");

CREATE TABLE IF NOT EXISTS "field_training_similarity_reports" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "submission_id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "compared_submission_id" UUID,
  "raw_score" DECIMAL(6, 4) NOT NULL,
  "adjusted_score" DECIMAL(6, 4) NOT NULL,
  "indicator_level" VARCHAR(20) NOT NULL,
  "exclusions_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "limitations_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "team_context" BOOLEAN NOT NULL DEFAULT false,
  "external_service_used" BOOLEAN NOT NULL DEFAULT false,
  "indicator_only" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_similarity_reports_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_similarity_reports_submission" ON "field_training_similarity_reports" ("submission_id", "created_at");

CREATE TABLE IF NOT EXISTS "field_training_integrity_cases" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "opportunity_id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "submission_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "status" VARCHAR(40) NOT NULL DEFAULT 'FLAGGED',
  "flag_reason" TEXT,
  "reviewer_id" UUID,
  "student_response" TEXT,
  "decision_reason" TEXT,
  "grade_unchanged" BOOLEAN NOT NULL DEFAULT true,
  "opened_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closed_at" TIMESTAMPTZ(6),
  CONSTRAINT "field_training_integrity_cases_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_integrity_cases_status" ON "field_training_integrity_cases" ("opportunity_id", "status");
CREATE INDEX IF NOT EXISTS "idx_ft_integrity_cases_student" ON "field_training_integrity_cases" ("student_id", "status");

CREATE TABLE IF NOT EXISTS "field_training_integrity_case_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "case_id" UUID NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "action" VARCHAR(60) NOT NULL,
  "from_status" VARCHAR(40),
  "to_status" VARCHAR(40),
  "reason" TEXT,
  "payload_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_integrity_case_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_integrity_case_events" ON "field_training_integrity_case_events" ("case_id", "created_at");

CREATE TABLE IF NOT EXISTS "field_training_integrity_questions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "case_id" UUID NOT NULL,
  "question_text" TEXT NOT NULL,
  "generated" BOOLEAN NOT NULL DEFAULT false,
  "reviewed" BOOLEAN NOT NULL DEFAULT false,
  "reviewed_by_id" UUID,
  "reviewed_at" TIMESTAMPTZ(6),
  "confidential_stripped" BOOLEAN NOT NULL DEFAULT true,
  "created_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_integrity_questions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_integrity_questions_case" ON "field_training_integrity_questions" ("case_id");

CREATE TABLE IF NOT EXISTS "field_training_integrity_oral_results" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "case_id" UUID NOT NULL,
  "method" VARCHAR(20) NOT NULL,
  "result_notes" TEXT NOT NULL,
  "recorded_by_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_integrity_oral_results_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "field_training_integrity_case_events"
  DROP CONSTRAINT IF EXISTS "field_training_integrity_case_events_case_id_fkey";
ALTER TABLE "field_training_integrity_case_events"
  ADD CONSTRAINT "field_training_integrity_case_events_case_id_fkey"
  FOREIGN KEY ("case_id") REFERENCES "field_training_integrity_cases"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_integrity_questions"
  DROP CONSTRAINT IF EXISTS "field_training_integrity_questions_case_id_fkey";
ALTER TABLE "field_training_integrity_questions"
  ADD CONSTRAINT "field_training_integrity_questions_case_id_fkey"
  FOREIGN KEY ("case_id") REFERENCES "field_training_integrity_cases"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "field_training_integrity_oral_results"
  DROP CONSTRAINT IF EXISTS "field_training_integrity_oral_results_case_id_fkey";
ALTER TABLE "field_training_integrity_oral_results"
  ADD CONSTRAINT "field_training_integrity_oral_results_case_id_fkey"
  FOREIGN KEY ("case_id") REFERENCES "field_training_integrity_cases"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
