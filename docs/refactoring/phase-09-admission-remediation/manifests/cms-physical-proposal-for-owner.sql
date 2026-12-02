-- PROPOSAL ONLY — do not apply to production without explicit owner authorization.
-- Verified on disposable 127.0.0.1:55432/eprojecto_phase8b_test only.
-- Does not insert _prisma_migrations rows by itself; packaging into prisma/migrations
-- requires a separate owner-approved migration authoring step.

ALTER TABLE "user_guides" ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "user_guides" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;
ALTER TABLE "user_guide_steps" ADD COLUMN IF NOT EXISTS "image_url" VARCHAR(1000);
ALTER TABLE "help_articles" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;
ALTER TABLE "help_articles" ADD COLUMN IF NOT EXISTS "target_university_ids" UUID[] DEFAULT ARRAY[]::UUID[];
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "organization_id" UUID;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "activation_status" VARCHAR(50);
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "onboarding_status" VARCHAR(50);
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "progress_min" INTEGER;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "progress_max" INTEGER;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "certificate_status" VARCHAR(50);
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "target_opportunity_id" UUID;
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "target_session_id" UUID;

DO $$ BEGIN
  CREATE TYPE "managed_popup_status" AS ENUM ('DRAFT', 'PUBLISHED', 'PAUSED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "managed_popups" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "managed_popups"
  ALTER COLUMN "status" TYPE "managed_popup_status"
  USING (
    CASE
      WHEN "status"::text = 'PAUSED' THEN 'PAUSED'::"managed_popup_status"
      WHEN "status"::text = 'ARCHIVED' THEN 'ARCHIVED'::"managed_popup_status"
      WHEN "status"::text = 'PUBLISHED' THEN 'PUBLISHED'::"managed_popup_status"
      ELSE 'DRAFT'::"managed_popup_status"
    END
  );
ALTER TABLE "managed_popups" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"managed_popup_status";
