'use strict';
const { createRequire } = require('module');
const path = require('path');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');
loadPhase8bEnv();
const req = createRequire(path.join(__dirname, '..', 'runtime', 'package.json'));
const { Client } = req('pg');

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const enums = await c.query(
    `SELECT t.typname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' AND t.typtype='e' AND t.typname ILIKE '%help%'`
  );
  const users = await c.query('SELECT count(*)::int AS c FROM users');
  const apps = await c.query('SELECT count(*)::int AS c FROM field_training_applications');
  const cols = await c.query(
    `SELECT column_name, data_type, column_default FROM information_schema.columns WHERE table_name='field_training_applications' AND column_name='completed_training_hours'`
  );
  const sampleHours = await c.query(
    'SELECT id, completed_training_hours FROM field_training_applications LIMIT 5'
  );
  const migrationHelp = await c.query(
    `SELECT migration_name FROM "_prisma_migrations" WHERE migration_name ILIKE '%help%' OR migration_name ILIKE '%content%'`
  );
  console.log(
    JSON.stringify(
      {
        helpEnums: enums.rows,
        users: users.rows[0],
        apps: apps.rows[0],
        completedHoursCol: cols.rows,
        sampleHours: sampleHours.rows.map((r) => ({
          id: r.id,
          hours: r.completed_training_hours,
        })),
        helpMigrations: migrationHelp.rows,
      },
      null,
      2
    )
  );
  await c.end();
})().catch((e) => {
  console.error(String(e.message || e).slice(0, 400));
  process.exit(1);
});
