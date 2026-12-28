-- Evidence-based career portfolio. Private by default. No fabricated credentials.

CREATE TABLE IF NOT EXISTS "field_training_career_portfolios" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "student_id" UUID NOT NULL,
  "professional_introduction" TEXT,
  "academic_background" TEXT,
  "career_interests" TEXT,
  "github_url" VARCHAR(2000),
  "portfolio_url" VARCHAR(2000),
  "cv_url" VARCHAR(2000),
  "linkedin_url" VARCHAR(2000),
  "selected_achievement_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "include_personal_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "share_enabled" BOOLEAN NOT NULL DEFAULT false,
  "share_token" VARCHAR(80),
  "share_sections_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "allow_indexing" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_career_portfolios_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_career_portfolios_student" ON "field_training_career_portfolios" ("student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_career_portfolios_share_token" ON "field_training_career_portfolios" ("share_token") WHERE "share_token" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "field_training_career_projects" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "student_id" UUID NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "technologies" TEXT,
  "individual_contribution" TEXT,
  "screenshot_names" TEXT,
  "demonstration_url" VARCHAR(2000),
  "repository_url" VARCHAR(2000),
  "verified_evidence_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "team_project_id" UUID,
  "include_team_member_names" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_career_projects_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_ft_career_projects_student" ON "field_training_career_projects" ("student_id");

CREATE TABLE IF NOT EXISTS "field_training_career_readiness_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "activity_code" VARCHAR(60) NOT NULL,
  "name_en" VARCHAR(160) NOT NULL,
  "name_ar" VARCHAR(160) NOT NULL,
  "evidence_keywords_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "mapped_task_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_career_readiness_rules_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_career_readiness_activity" ON "field_training_career_readiness_rules" ("activity_code");

INSERT INTO "field_training_career_readiness_rules" ("activity_code", "name_en", "name_ar", "evidence_keywords_json")
SELECT seed.activity_code, seed.name_en, seed.name_ar, seed.keywords::jsonb
FROM (VALUES
  ('CV_DEVELOPMENT', 'CV development', 'إعداد السيرة الذاتية', '["cv","resume","سيرة"]'),
  ('LINKEDIN_OPTIMIZATION', 'LinkedIn optimization', 'تحسين LinkedIn', '["linkedin"]'),
  ('PORTFOLIO_PREPARATION', 'Portfolio preparation', 'إعداد ملف الإنجاز', '["portfolio","ملف إنجاز"]'),
  ('TECHNICAL_DOCUMENTATION', 'Technical project documentation', 'توثيق المشروع التقني', '["documentation","توثيق"]'),
  ('INTERVIEW_PREPARATION', 'Interview preparation', 'الاستعداد للمقابلة', '["interview","مقابلة"]'),
  ('JOB_APPLICATION_READINESS', 'Job application readiness', 'جاهزية التقديم الوظيفي', '["application","تقديم"]')
) AS seed(activity_code, name_en, name_ar, keywords)
WHERE NOT EXISTS (
  SELECT 1 FROM "field_training_career_readiness_rules" existing WHERE existing.activity_code = seed.activity_code
);
