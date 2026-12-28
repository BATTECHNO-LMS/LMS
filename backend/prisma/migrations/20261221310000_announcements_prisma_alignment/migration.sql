-- Reconcile announcement tables with the current Prisma client.
-- Additive and idempotent. Production execution requires owner authorization.
-- Legacy columns are preserved.

ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "blocks_usage" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "max_impressions" INTEGER;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "cta_label" VARCHAR(120);
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcements' AND column_name = 'is_blocking'
  ) THEN
    UPDATE "announcements" SET "blocks_usage" = COALESCE("is_blocking", false);
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcements' AND column_name = 'max_displays'
  ) THEN
    UPDATE "announcements" SET "max_impressions" = "max_displays" WHERE "max_impressions" IS NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcements' AND column_name = 'cta_label_ar'
  ) THEN
    UPDATE "announcements" SET "cta_label" = "cta_label_ar" WHERE "cta_label" IS NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcements' AND column_name = 'content_version'
  ) THEN
    UPDATE "announcements" SET "version" = COALESCE("content_version", 1);
  END IF;
END $$;

ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "activation_status" VARCHAR(50);
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "onboarding_status" VARCHAR(50);
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "progress_min" INTEGER;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "progress_max" INTEGER;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "certificate_status" VARCHAR(50);

ALTER TABLE "announcement_channels" ADD COLUMN IF NOT EXISTS "channel_code" "announcement_channel_type";

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcement_channels' AND column_name = 'channel_type'
  ) THEN
    UPDATE "announcement_channels"
    SET "channel_code" = "channel_type"
    WHERE "channel_code" IS NULL;
  END IF;
END $$;

ALTER TABLE "announcement_user_states" ADD COLUMN IF NOT EXISTS "channel_code" VARCHAR(50);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcement_user_states' AND column_name = 'channel_seen'
  ) THEN
    UPDATE "announcement_user_states"
    SET "channel_code" = "channel_seen"
    WHERE "channel_code" IS NULL;
  END IF;
END $$;
