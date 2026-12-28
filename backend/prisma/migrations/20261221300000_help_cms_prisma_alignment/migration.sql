-- Reconcile help/CMS tables with the current Prisma client.
-- Additive and idempotent. Production execution requires owner authorization.
-- Legacy columns are preserved.

DO $$ BEGIN
  CREATE TYPE "help_content_status" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "user_guide_status" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "managed_popup_status" AS ENUM ('DRAFT', 'PUBLISHED', 'PAUSED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user_guides' AND column_name = 'status'
      AND udt_name <> 'user_guide_status'
  ) THEN
    ALTER TABLE "user_guides" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "user_guides" ALTER COLUMN "status" TYPE "user_guide_status" USING "status"::text::"user_guide_status";
    ALTER TABLE "user_guides" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user_guide_steps' AND column_name = 'status'
      AND udt_name <> 'help_content_status'
  ) THEN
    ALTER TABLE "user_guide_steps" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "user_guide_steps" ALTER COLUMN "status" TYPE "help_content_status" USING "status"::text::"help_content_status";
    ALTER TABLE "user_guide_steps" ALTER COLUMN "status" SET DEFAULT 'PUBLISHED';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'help_categories' AND column_name = 'status'
      AND udt_name <> 'help_content_status'
  ) THEN
    ALTER TABLE "help_categories" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "help_categories" ALTER COLUMN "status" TYPE "help_content_status" USING "status"::text::"help_content_status";
    ALTER TABLE "help_categories" ALTER COLUMN "status" SET DEFAULT 'PUBLISHED';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'help_articles' AND column_name = 'status'
      AND udt_name <> 'help_content_status'
  ) THEN
    ALTER TABLE "help_articles" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "help_articles" ALTER COLUMN "status" TYPE "help_content_status" USING "status"::text::"help_content_status";
    ALTER TABLE "help_articles" ALTER COLUMN "status" SET DEFAULT 'PUBLISHED';
  END IF;
END $$;

ALTER TABLE "help_articles" ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "help_articles" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;
ALTER TABLE "help_articles" ADD COLUMN IF NOT EXISTS "target_university_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'help_articles' AND column_name = 'content_version'
  ) THEN
    UPDATE "help_articles" SET "version" = COALESCE("content_version", 1);
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'help_articles' AND column_name = 'target_university_id'
  ) THEN
    UPDATE "help_articles"
    SET "target_university_ids" = ARRAY["target_university_id"]
    WHERE "target_university_id" IS NOT NULL
      AND (cardinality("target_university_ids") = 0 OR "target_university_ids" IS NULL);
  END IF;
END $$;

ALTER TABLE "help_article_versions" ADD COLUMN IF NOT EXISTS "target_roles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "help_article_versions" ADD COLUMN IF NOT EXISTS "related_route" VARCHAR(255);
ALTER TABLE "help_article_versions" ADD COLUMN IF NOT EXISTS "contextual_key" VARCHAR(100);
ALTER TABLE "help_article_versions" ADD COLUMN IF NOT EXISTS "is_faq" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "help_article_versions" ADD COLUMN IF NOT EXISTS "snapshot_json" JSONB;
ALTER TABLE "help_article_versions" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;

ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "target_opportunity_id" UUID;
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "target_session_id" UUID;
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "target_pages" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "max_impressions" INTEGER;
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'managed_popups' AND column_name = 'page_routes'
  ) THEN
    UPDATE "managed_popups"
    SET "target_pages" = COALESCE("page_routes", ARRAY[]::TEXT[])
    WHERE cardinality("target_pages") = 0;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'managed_popups' AND column_name = 'max_displays'
  ) THEN
    UPDATE "managed_popups" SET "max_impressions" = "max_displays" WHERE "max_impressions" IS NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'managed_popups' AND column_name = 'content_version'
  ) THEN
    UPDATE "managed_popups" SET "version" = COALESCE("content_version", 1);
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'managed_popups' AND column_name = 'target_opportunity_ids'
  ) THEN
    UPDATE "managed_popups"
    SET "target_opportunity_id" = "target_opportunity_ids"[1]
    WHERE "target_opportunity_id" IS NULL
      AND "target_opportunity_ids" IS NOT NULL
      AND cardinality("target_opportunity_ids") > 0;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'managed_popups' AND column_name = 'target_session_ids'
  ) THEN
    UPDATE "managed_popups"
    SET "target_session_id" = "target_session_ids"[1]
    WHERE "target_session_id" IS NULL
      AND "target_session_ids" IS NOT NULL
      AND cardinality("target_session_ids") > 0;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'managed_popups' AND column_name = 'status'
      AND udt_name <> 'managed_popup_status'
  ) THEN
    ALTER TABLE "managed_popups" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "managed_popups" ALTER COLUMN "status" TYPE "managed_popup_status" USING "status"::text::"managed_popup_status";
    ALTER TABLE "managed_popups" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
  END IF;
END $$;
