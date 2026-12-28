-- Align help-guide tables with the current Prisma client without dropping legacy columns.
-- Production execution requires owner authorization. This file is additive and idempotent.

ALTER TABLE "user_guides" ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "user_guides" ADD COLUMN IF NOT EXISTS "can_skip" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "user_guides" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user_guides' AND column_name = 'skippable'
  ) THEN
    UPDATE "user_guides" SET "can_skip" = "skippable";
  END IF;
END $$;

ALTER TABLE "user_guide_steps" ADD COLUMN IF NOT EXISTS "can_skip" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "user_guide_steps" ADD COLUMN IF NOT EXISTS "image_url" VARCHAR(1000);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user_guide_steps' AND column_name = 'skippable'
  ) THEN
    UPDATE "user_guide_steps" SET "can_skip" = "skippable";
  END IF;
END $$;
