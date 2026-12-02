'use strict';
/**
 * Apply ONLY to disposable Phase 8B PostgreSQL.
 * Does NOT create/mark Prisma migrations.
 * Does NOT touch production.
 */
const path = require('path');
const fs = require('fs');
const root = path.resolve(__dirname, '../../../..');
const { loadPhase8bEnv } = require(path.join(root, 'qa/phase-08b/scripts/load-phase8b-env.cjs'));
loadPhase8bEnv();
const { Client } = require(path.join(root, 'qa/phase-08b/runtime/node_modules/pg'));

const SQL = `
-- CMS physical compatibility (disposable verification only)
ALTER TABLE "user_guides" ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "user_guides" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;
ALTER TABLE "user_guide_steps" ADD COLUMN IF NOT EXISTS "image_url" VARCHAR(1000);
ALTER TABLE "help_articles" ADD COLUMN IF NOT EXISTS "published_by_id" UUID;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "organization_id" UUID;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "activation_status" VARCHAR(50);
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "onboarding_status" VARCHAR(50);
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "progress_min" INTEGER;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "progress_max" INTEGER;
ALTER TABLE "announcement_targets" ADD COLUMN IF NOT EXISTS "certificate_status" VARCHAR(50);

-- Singular targeting columns expected by current Prisma/app (arrays remain for legacy).
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "target_opportunity_id" UUID;
ALTER TABLE "managed_popups" ADD COLUMN IF NOT EXISTS "target_session_id" UUID;

-- help_articles: Prisma uses UUID[] target_university_ids; SQL has singular. Add array column if missing.
ALTER TABLE "help_articles" ADD COLUMN IF NOT EXISTS "target_university_ids" UUID[] DEFAULT ARRAY[]::UUID[];

-- Popup status needs PAUSED; historical SQL used content_publish_status without PAUSED.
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
`;

async function main() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const host = new URL(process.env.DATABASE_URL).hostname;
  const port = new URL(process.env.DATABASE_URL).port;
  const db = new URL(process.env.DATABASE_URL).pathname.replace(/^\//, '');
  if (host !== '127.0.0.1' || port !== '55432' || db !== 'eprojecto_phase8b_test') {
    throw new Error('Refusing to apply outside disposable Phase 8B target');
  }
  await c.query(SQL);
  const check = await c.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_name='user_guides' AND column_name IN ('version','published_by_id','skippable')
    ORDER BY 1`);
  const out = {
    appliedAt: new Date().toISOString(),
    target: '127.0.0.1:55432/eprojecto_phase8b_test',
    userGuidesColumns: check.rows.map((r) => r.column_name),
    note: 'Disposable only. Production requires separate owner authorization. No _prisma_migrations row inserted.',
  };
  const dest = path.join(__dirname, '..', 'manifests', 'cms-physical-disposable-apply.json');
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ ok: true, ...out }));
  await c.end();
}

main().catch((e) => {
  console.error('ERR', String(e && e.message ? e.message : e).slice(0, 400));
  process.exit(1);
});
