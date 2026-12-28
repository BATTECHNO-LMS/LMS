-- Task analytics warning rules, explainable warnings, intervention history,
-- and notification deduplication. Scoring and access policy are unchanged.

CREATE TABLE IF NOT EXISTS "field_training_analytics_warning_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "indicator_code" VARCHAR(60) NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "threshold_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "definition" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_analytics_warning_rules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_analytics_warning_rules_code"
  ON "field_training_analytics_warning_rules" ("indicator_code");

INSERT INTO "field_training_analytics_warning_rules" ("indicator_code", "enabled", "threshold_json", "definition")
SELECT seed.indicator_code, seed.enabled, seed.threshold_json, seed.definition
FROM (VALUES
  ('MULTIPLE_OVERDUE_MANDATORY', true, '{"min_count":2}'::jsonb, 'Warn when a student has at least the configured number of overdue mandatory assignment instances. Optional tasks are excluded.'),
  ('REPEATED_FAILED_ATTEMPTS', true, '{"min_count":2}'::jsonb, 'Warn when a student has at least the configured number of failed mandatory attempts or rejected mandatory submissions.'),
  ('EXTENDED_INACTIVITY', true, '{"days":14}'::jsonb, 'Warn when a student has no non-draft task submission activity for the configured number of days after training start.'),
  ('DELAYED_MILESTONES', true, '{"days":7}'::jsonb, 'Warn when a milestone stage remains incomplete after the configured delay from its release or the training start.'),
  ('APPROACHING_TRAINING_DEADLINE', true, '{"days":7}'::jsonb, 'Warn when the opportunity end date is within the configured window and mandatory assignments remain incomplete.'),
  ('MISSING_REQUIRED_ASSESSMENTS', true, '{}'::jsonb, 'Warn when a required PRE or POST assessment has no submitted attempt.'),
  ('PROGRESS_GAP', true, '{"max_completion_rate":0.5}'::jsonb, 'Warn when mandatory completion is below the configured rate. Optional tasks are excluded from the denominator.')
) AS seed(indicator_code, enabled, threshold_json, definition)
WHERE NOT EXISTS (
  SELECT 1 FROM "field_training_analytics_warning_rules" existing WHERE existing.indicator_code = seed.indicator_code
);

CREATE TABLE IF NOT EXISTS "field_training_analytics_notification_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "reminder_frequency_hours" INTEGER NOT NULL DEFAULT 72,
  "escalate_after_hours" INTEGER NOT NULL DEFAULT 168,
  "recipient_roles" JSONB NOT NULL DEFAULT '["instructor","admin"]'::jsonb,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_analytics_notification_rules_pkey" PRIMARY KEY ("id")
);

INSERT INTO "field_training_analytics_notification_rules" ("reminder_frequency_hours", "escalate_after_hours", "recipient_roles", "enabled")
SELECT 72, 168, '["instructor","admin"]'::jsonb, true
WHERE NOT EXISTS (SELECT 1 FROM "field_training_analytics_notification_rules" LIMIT 1);

CREATE TABLE IF NOT EXISTS "field_training_task_warnings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "opportunity_id" UUID NOT NULL,
  "application_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "indicator_code" VARCHAR(60) NOT NULL,
  "status" VARCHAR(30) NOT NULL DEFAULT 'OPEN',
  "severity" VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
  "title" VARCHAR(255) NOT NULL,
  "trigger_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "acknowledged_at" TIMESTAMPTZ(6),
  "acknowledged_by_id" UUID,
  "assigned_to_id" UUID,
  "resolved_at" TIMESTAMPTZ(6),
  "resolved_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_task_warnings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ft_task_warnings_opp_status" ON "field_training_task_warnings" ("opportunity_id", "status");
CREATE INDEX IF NOT EXISTS "idx_ft_task_warnings_student" ON "field_training_task_warnings" ("student_id", "status");
CREATE INDEX IF NOT EXISTS "idx_ft_task_warnings_indicator" ON "field_training_task_warnings" ("indicator_code");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_task_warnings_open"
  ON "field_training_task_warnings" ("application_id", "indicator_code")
  WHERE "status" IN ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS');

CREATE TABLE IF NOT EXISTS "field_training_task_warning_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "warning_id" UUID NOT NULL,
  "action" VARCHAR(40) NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "note" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_task_warning_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ft_task_warning_events_warning"
  ON "field_training_task_warning_events" ("warning_id", "created_at");

ALTER TABLE "field_training_task_warning_events"
  DROP CONSTRAINT IF EXISTS "field_training_task_warning_events_warning_id_fkey";
ALTER TABLE "field_training_task_warning_events"
  ADD CONSTRAINT "field_training_task_warning_events_warning_id_fkey"
  FOREIGN KEY ("warning_id") REFERENCES "field_training_task_warnings"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "field_training_analytics_notification_log" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "dedupe_key" VARCHAR(180) NOT NULL,
  "warning_id" UUID,
  "recipient_user_id" UUID NOT NULL,
  "channel" VARCHAR(40) NOT NULL DEFAULT 'in_app',
  "payload_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_training_analytics_notification_log_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ft_analytics_notification_dedupe"
  ON "field_training_analytics_notification_log" ("dedupe_key");
CREATE INDEX IF NOT EXISTS "idx_ft_analytics_notification_warning"
  ON "field_training_analytics_notification_log" ("warning_id");
