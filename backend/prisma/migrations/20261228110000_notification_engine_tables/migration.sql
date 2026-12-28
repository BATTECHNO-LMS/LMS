-- Create the notification engine objects that fresh installs lack.
-- Production already has these tables, so every statement is a no-op there.

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "notification_rule_status" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "notification_priority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "notification_aggregation_mode" AS ENUM ('NONE', 'PER_ENTITY', 'HOURLY_DIGEST', 'DAILY_DIGEST', 'WEEKLY_DIGEST');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "notification_channel" AS ENUM ('IN_APP', 'NOTIFICATION_CENTER', 'BELL', 'POPUP', 'TOP_BANNER', 'EMAIL', 'PUSH');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "notification_delivery_status" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'DELIVERED', 'READ', 'FAILED', 'CANCELLED', 'SKIPPED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "notification_category" AS ENUM ('ACCOUNT', 'OPPORTUNITY', 'APPLICATION', 'SESSION', 'ATTENDANCE', 'TASK', 'TEST', 'PROGRESS', 'CERTIFICATE', 'REPORT', 'SUPPORT', 'ANNOUNCEMENT', 'SYSTEM');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "notification_rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name_ar" VARCHAR(255) NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "status" "notification_rule_status" NOT NULL DEFAULT 'DRAFT',
    "category" "notification_category" NOT NULL,
    "priority" "notification_priority" NOT NULL DEFAULT 'NORMAL',
    "target_roles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "target_scope" JSONB,
    "channels" "notification_channel"[] DEFAULT ARRAY['IN_APP', 'NOTIFICATION_CENTER', 'BELL']::"notification_channel"[],
    "is_critical" BOOLEAN NOT NULL DEFAULT false,
    "requires_acknowledgement" BOOLEAN NOT NULL DEFAULT false,
    "aggregation_mode" "notification_aggregation_mode" NOT NULL DEFAULT 'NONE',
    "delay_seconds" INTEGER NOT NULL DEFAULT 0,
    "is_immediate" BOOLEAN NOT NULL DEFAULT true,
    "user_can_disable" BOOLEAN NOT NULL DEFAULT true,
    "extra_conditions" JSONB,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_by_id" UUID,
    "updated_by_id" UUID,
    "published_by_id" UUID,
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "notification_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "rule_id" UUID NOT NULL,
    "role_code" VARCHAR(50) NOT NULL,
    "channel" "notification_channel" NOT NULL DEFAULT 'IN_APP',
    "title_template" VARCHAR(500) NOT NULL,
    "body_template" TEXT NOT NULL,
    "action_label_template" VARCHAR(120),
    "action_url_template" VARCHAR(1000),
    "locale" VARCHAR(10) NOT NULL DEFAULT 'ar',
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "notification_rule_status" NOT NULL DEFAULT 'ACTIVE',
    "created_by_id" UUID,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "notification_deliveries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "notification_id" UUID NOT NULL,
    "channel" "notification_channel" NOT NULL,
    "status" "notification_delivery_status" NOT NULL DEFAULT 'PENDING',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "provider_message_id" VARCHAR(255),
    "sent_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "failed_at" TIMESTAMPTZ(6),
    "next_retry_at" TIMESTAMPTZ(6),
    "failure_code" VARCHAR(80),
    "failure_message_safe" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "notification_preferences" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "notification_category" "notification_category" NOT NULL,
    "channel" "notification_channel" NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "notification_digests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "digest_key" VARCHAR(200) NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "entity_type" VARCHAR(80),
    "entity_id" UUID,
    "aggregation" "notification_aggregation_mode" NOT NULL DEFAULT 'DAILY_DIGEST',
    "item_count" INTEGER NOT NULL DEFAULT 0,
    "payload_json" JSONB,
    "status" VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    "flush_at" TIMESTAMPTZ(6),
    "flushed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_digests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_rules_event" ON "notification_rules"("event_type");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_rules_status" ON "notification_rules"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_rules_category" ON "notification_rules"("category");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_templates_rule" ON "notification_templates"("rule_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_templates_role" ON "notification_templates"("role_code");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "uq_notification_templates_rule_role_channel_locale" ON "notification_templates"("rule_id", "role_code", "channel", "locale");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_deliveries_notification" ON "notification_deliveries"("notification_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_deliveries_channel" ON "notification_deliveries"("channel");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_deliveries_status" ON "notification_deliveries"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_preferences_user" ON "notification_preferences"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "uq_notification_preferences_user_cat_channel" ON "notification_preferences"("user_id", "notification_category", "channel");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_digests_user_status" ON "notification_digests"("user_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_notification_digests_flush" ON "notification_digests"("flush_at");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "uq_notification_digests_key" ON "notification_digests"("digest_key");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "notification_templates" ADD CONSTRAINT "notification_templates_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "notification_rules"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "idx_notifications_event_type" ON "notifications"("event_type");
CREATE INDEX IF NOT EXISTS "idx_notifications_category" ON "notifications"("category");
CREATE INDEX IF NOT EXISTS "idx_notifications_archived" ON "notifications"("archived_at");

-- Match the lengths accepted by the API.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notification_templates' AND column_name = 'action_url_template' AND character_maximum_length < 1000) THEN
    ALTER TABLE "notification_templates" ALTER COLUMN "action_url_template" TYPE VARCHAR(1000);
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notification_digests' AND column_name = 'status' AND character_maximum_length < 30) THEN
    ALTER TABLE "notification_digests" ALTER COLUMN "status" TYPE VARCHAR(30);
  END IF;
END $$;
