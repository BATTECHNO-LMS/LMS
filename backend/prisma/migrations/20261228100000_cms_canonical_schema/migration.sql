-- Reconcile CMS, announcement and popup tables with the canonical production schema.
-- Production already uses cta_label, specialization_id and announcement_channel_code,
-- so those branches are no-ops there. Legacy fresh-install columns are preserved.

-- managed_popups.cta_label
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "cta_label" VARCHAR(120);
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'managed_popups' AND column_name = 'cta_label_ar'
  ) THEN
    UPDATE "managed_popups" SET "cta_label" = "cta_label_ar" WHERE "cta_label" IS NULL AND "cta_label_ar" IS NOT NULL;
  END IF;
END $$;

-- announcement_targets.specialization_id
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "specialization_id" UUID;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcement_targets' AND column_name = 'specialty_id'
  ) THEN
    UPDATE "announcement_targets" SET "specialization_id" = "specialty_id"
    WHERE "specialization_id" IS NULL AND "specialty_id" IS NOT NULL;
  END IF;
END $$;

-- announcement_channels.channel_code uses the announcement_channel_code enum.
DO $$ BEGIN
  CREATE TYPE "announcement_channel_code" AS ENUM (
    'TOP_BANNER', 'DASHBOARD_CARD', 'POPUP', 'NOTIFICATION_CENTER', 'IN_APP_NOTIFICATION',
    'CONTEXTUAL_BLOCK', 'EMAIL', 'PUSH_NOTIFICATION', 'SMS'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcement_channels' AND column_name = 'channel_type'
  ) THEN
    UPDATE "announcement_channels" SET "channel_code" = "channel_type" WHERE "channel_code" IS NULL;
    ALTER TABLE "announcement_channels" ALTER COLUMN "channel_type" DROP NOT NULL;
    -- Move the legacy uniqueness and lookup indexes onto the canonical column.
    DROP INDEX IF EXISTS "uq_announcement_channels";
    DROP INDEX IF EXISTS "idx_announcement_channels_type";
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcement_channels' AND column_name = 'channel_code'
      AND udt_name <> 'announcement_channel_code'
  ) THEN
    ALTER TABLE "announcement_channels"
      ALTER COLUMN "channel_code" TYPE "announcement_channel_code" USING "channel_code"::text::"announcement_channel_code";
    ALTER TABLE "announcement_channels" ALTER COLUMN "channel_code" SET NOT NULL;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_announcement_channels" ON "announcement_channels"("announcement_id", "channel_code");
CREATE INDEX IF NOT EXISTS "idx_announcement_channels_code" ON "announcement_channels"("channel_code");

ALTER TYPE "announcement_target_type" ADD VALUE IF NOT EXISTS 'ACTIVATION_STATUS';
ALTER TYPE "announcement_target_type" ADD VALUE IF NOT EXISTS 'ONBOARDING_STATUS';
ALTER TYPE "announcement_target_type" ADD VALUE IF NOT EXISTS 'PROGRESS_RANGE';
ALTER TYPE "announcement_target_type" ADD VALUE IF NOT EXISTS 'CERTIFICATE_STATUS';

-- Target identifier arrays are TEXT[] in production and in the Prisma schema.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND udt_name = '_uuid'
      AND (table_name, column_name) IN (
        ('help_articles', 'target_university_ids'),
        ('help_categories', 'target_university_ids'),
        ('managed_popups', 'target_university_ids'),
        ('managed_popups', 'target_specialty_ids'),
        ('managed_popups', 'target_user_ids')
      )
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I DROP DEFAULT', r.table_name, r.column_name);
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE TEXT[] USING %I::text[]', r.table_name, r.column_name, r.column_name);
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I SET DEFAULT ARRAY[]::TEXT[]', r.table_name, r.column_name);
  END LOOP;
END $$;

-- Widen columns that the API already accepts at these lengths. Widening is backward compatible.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.table_name, c.column_name, w.len
    FROM (VALUES
      ('announcements', 'image_url', 1000),
      ('announcements', 'cta_url', 1000),
      ('managed_popups', 'image_url', 1000),
      ('managed_popups', 'cta_url', 1000),
      ('user_guide_steps', 'image_url', 1000),
      ('notifications', 'deduplication_key', 320)
    ) AS w(tbl, col, len)
    JOIN information_schema.columns c
      ON c.table_schema = 'public' AND c.table_name = w.tbl AND c.column_name = w.col
    WHERE c.character_maximum_length < w.len
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE VARCHAR(%s)', r.table_name, r.column_name, r.len);
  END LOOP;
END $$;
