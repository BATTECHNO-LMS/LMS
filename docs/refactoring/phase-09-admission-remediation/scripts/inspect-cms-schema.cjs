'use strict';
const path = require('path');
const fs = require('fs');
const root = path.resolve(__dirname, '../../../..');
const { loadPhase8bEnv } = require(path.join(root, 'qa/phase-08b/scripts/load-phase8b-env.cjs'));
loadPhase8bEnv();
const { Client } = require(path.join(root, 'qa/phase-08b/runtime/node_modules/pg'));

async function main() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const cols = await c.query(`
    SELECT table_name, column_name, data_type, udt_name, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema='public'
      AND table_name IN (
        'announcements','managed_popups','user_guides','user_guide_steps',
        'help_articles','help_categories','announcement_targets','announcement_channels'
      )
    ORDER BY table_name, ordinal_position`);
  const enums = await c.query(`
    SELECT t.typname, e.enumlabel
    FROM pg_type t JOIN pg_enum e ON t.oid=e.enumtypid
    WHERE t.typname IN (
      'content_publish_status','managed_popup_status','user_guide_status',
      'announcement_status','managed_popup_type','announcement_channel_type',
      'announcement_channel_code','announcement_target_type'
    )
    ORDER BY 1,2`);
  const migs = await c.query(`
    SELECT migration_name, finished_at
    FROM _prisma_migrations
    WHERE migration_name LIKE '%content%' OR migration_name LIKE '%help%' OR migration_name LIKE '%user_guide%'
    ORDER BY finished_at`);
  const out = {
    measuredAt: new Date().toISOString(),
    columns: cols.rows,
    enums: enums.rows,
    relatedMigrations: migs.rows,
  };
  const dest = path.join(__dirname, '..', 'manifests', 'cms-db-schema-actual.json');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ ok: true, columns: cols.rows.length, enums: enums.rows.length, dest }));
  await c.end();
}

main().catch((e) => {
  console.error('ERR', String(e && e.message ? e.message : e).slice(0, 300));
  process.exit(1);
});
