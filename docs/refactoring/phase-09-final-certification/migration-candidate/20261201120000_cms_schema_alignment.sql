-- ============================================================================
-- PROPOSAL ONLY — outside active prisma/migrations chain until owner authorization.
-- Proposed migration id: 20261201120000_cms_schema_alignment
-- Depends on: 20261020160000_field_training_phase3_qr_intervention_external (latest applied)
-- Target: additive CMS alignment + managed_popup_status type (PAUSED support)
-- Fail-closed: unexpected enum labels or incompatible existing columns abort the migration.
-- ============================================================================

BEGIN;

-- ---------- Preconditions: incompatible existing column definitions ----------
DO $$
DECLARE
  incompat text;
BEGIN
  SELECT string_agg(format('%s.%s:%s', table_name, column_name, data_type), ', ')
    INTO incompat
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND (
      (table_name = 'user_guides' AND column_name = 'version' AND data_type <> 'integer')
      OR (table_name = 'user_guides' AND column_name = 'published_by_id' AND udt_name <> 'uuid')
      OR (table_name = 'managed_popups' AND column_name = 'published_by_id' AND udt_name <> 'uuid')
      OR (table_name = 'managed_popups' AND column_name = 'target_opportunity_id' AND udt_name <> 'uuid')
      OR (table_name = 'managed_popups' AND column_name = 'target_session_id' AND udt_name <> 'uuid')
      OR (table_name = 'user_guide_steps' AND column_name = 'image_url' AND data_type NOT IN ('character varying', 'text'))
      OR (table_name = 'help_articles' AND column_name = 'published_by_id' AND udt_name <> 'uuid')
      OR (table_name = 'help_articles' AND column_name = 'target_university_ids' AND udt_name <> '_uuid')
      OR (table_name = 'announcement_targets' AND column_name = 'organization_id' AND udt_name <> 'uuid')
      OR (table_name = 'announcement_targets' AND column_name IN ('activation_status','onboarding_status','certificate_status') AND data_type NOT IN ('character varying','text'))
      OR (table_name = 'announcement_targets' AND column_name IN ('progress_min','progress_max') AND data_type <> 'integer')
    );
  IF incompat IS NOT NULL THEN
    RAISE EXCEPTION 'CMS_MIGRATION_ABORT: incompatible existing column definition(s): %', incompat;
  END IF;
END $$;

-- ---------- Additive columns (nullable / defaulted; preserve existing rows) ----------
ALTER TABLE "user_guides" ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "user_guides" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;
ALTER TABLE "user_guide_steps" ADD COLUMN IF NOT EXISTS "image_url" VARCHAR(1000);
ALTER TABLE "help_articles" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;
ALTER TABLE "help_articles" ADD COLUMN IF NOT EXISTS "target_university_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "organization_id" UUID;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "activation_status" VARCHAR(50);
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "onboarding_status" VARCHAR(50);
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "progress_min" INTEGER;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "progress_max" INTEGER;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "certificate_status" VARCHAR(50);
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "target_opportunity_id" UUID;
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "target_session_id" UUID;

-- Backfill university array from historical singular column when present (additive; does not drop singular).
UPDATE "help_articles"
SET "target_university_ids" = ARRAY["target_university_id"]
WHERE "target_university_id" IS NOT NULL
  AND cardinality("target_university_ids") = 0;

-- Backfill singular popup targeting from first historical array element when singular is null.
UPDATE "managed_popups"
SET "target_opportunity_id" = "target_opportunity_ids"[1]
WHERE "target_opportunity_id" IS NULL
  AND "target_opportunity_ids" IS NOT NULL
  AND cardinality("target_opportunity_ids") >= 1;

UPDATE "managed_popups"
SET "target_session_id" = "target_session_ids"[1]
WHERE "target_session_id" IS NULL
  AND "target_session_ids" IS NOT NULL
  AND cardinality("target_session_ids") >= 1;

-- ---------- managed_popup_status: create or verify exact labels ----------
DO $$
DECLARE
  labels text[];
  bad_count integer;
  src_type regtype;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'managed_popup_status') THEN
    SELECT array_agg(e.enumlabel ORDER BY e.enumsortorder)
      INTO labels
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = 'managed_popup_status';
    IF labels IS DISTINCT FROM ARRAY['DRAFT','PUBLISHED','PAUSED','ARCHIVED']::text[] THEN
      RAISE EXCEPTION 'CMS_MIGRATION_ABORT: managed_popup_status exists with unexpected labels: %', labels;
    END IF;
  ELSE
    CREATE TYPE "managed_popup_status" AS ENUM ('DRAFT', 'PUBLISHED', 'PAUSED', 'ARCHIVED');
  END IF;

  -- Fail closed: unknown historical status values must not be remapped.
  SELECT COUNT(*) INTO bad_count
  FROM "managed_popups"
  WHERE "status"::text NOT IN ('DRAFT', 'PUBLISHED', 'PAUSED', 'ARCHIVED');
  IF bad_count > 0 THEN
    RAISE EXCEPTION 'CMS_MIGRATION_ABORT: % managed_popups row(s) have unsupported status values', bad_count;
  END IF;

  -- Convert column type only when still using content_publish_status (or text-compatible).
  SELECT atttypid::regtype INTO src_type
  FROM pg_attribute
  WHERE attrelid = '"managed_popups"'::regclass AND attname = 'status' AND NOT attisdropped;
  IF src_type IS DISTINCT FROM '"managed_popup_status"'::regtype THEN
    ALTER TABLE "managed_popups" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "managed_popups"
      ALTER COLUMN "status" TYPE "managed_popup_status"
      USING ("status"::text::"managed_popup_status");
    ALTER TABLE "managed_popups" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"managed_popup_status";
  END IF;
END $$;

COMMIT;
