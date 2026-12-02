/**
 * Fresh install: empty disposable DB → baseline init → migrate deploy.
 * Never touches Neon. Never prints secrets.
 */
'use strict';

const { spawnSync } = require('child_process');
const path = require('path');
const { createRequire } = require('module');
const runtimeRequire = createRequire(path.join(__dirname, '..', 'runtime', 'package.json'));
const { Client } = runtimeRequire('pg');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');
const { OWNERSHIP_MARKER, APPROVED_DB, redactUrl } = require('./phase8bGuard.cjs');

const BACKEND = path.join(__dirname, '..', '..', '..', 'backend');

async function resetPublicSchema() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query('DROP SCHEMA IF EXISTS public CASCADE');
  await client.query('CREATE SCHEMA public');
  await client.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
  await client.end();
}

async function restoreOwnershipMarker() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query(`
    CREATE TABLE IF NOT EXISTS ${OWNERSHIP_MARKER} (
      id boolean PRIMARY KEY DEFAULT true,
      project text NOT NULL,
      run_id text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await client.query(`DELETE FROM ${OWNERSHIP_MARKER}`);
  await client.query(
    `INSERT INTO ${OWNERSHIP_MARKER} (id, project, run_id) VALUES (true, $1, $2)`,
    ['eprojecto-phase8b', process.env.EPROJECTO_PHASE8B_RUN_ID]
  );
  const migrations = await client.query(
    `SELECT migration_name FROM "_prisma_migrations" ORDER BY finished_at NULLS LAST, migration_name`
  );
  await client.end();
  return migrations.rows.map((r) => r.migration_name);
}

function run(cmd, args, extraEnv = {}) {
  const result = spawnSync(cmd, args, {
    cwd: BACKEND,
    env: { ...process.env, ...extraEnv },
    encoding: 'utf8',
    shell: process.platform === 'win32',
    windowsHide: true,
  });
  if (result.stdout) process.stdout.write(result.stdout.replace(/postgresql:\/\/[^\s"']+/gi, '[REDACTED_URL]'));
  if (result.stderr) process.stderr.write(result.stderr.replace(/postgresql:\/\/[^\s"']+/gi, '[REDACTED_URL]'));
  if (result.status !== 0) {
    throw new Error(`Command failed: ${cmd} ${args.join(' ')} exit=${result.status}`);
  }
}

async function main() {
  const safety = loadPhase8bEnv();
  console.log(JSON.stringify({ step: 'guard', ...safety }));

  await resetPublicSchema();
  console.log(JSON.stringify({ step: 'schema_reset', database: APPROVED_DB, redacted: redactUrl(process.env.DATABASE_URL) }));

  run(
    'npm',
    ['run', 'db:init-empty'],
    {
      ALLOW_EMPTY_DB_INIT: 'true',
      EMPTY_DB_BASELINE_VERSION: 'v1',
      // Prevent dotenv from needing production secrets; DATABASE_URL already set
    }
  );
  console.log(JSON.stringify({ step: 'baseline_init', ok: true }));

  run('npx', ['prisma', 'migrate', 'deploy']);
  console.log(JSON.stringify({ step: 'migrate_deploy', ok: true }));

  const applied = await restoreOwnershipMarker();
  console.log(
    JSON.stringify({
      step: 'done',
      migrationCount: applied.length,
      ownershipRestored: true,
      first: applied[0] || null,
      last: applied[applied.length - 1] || null,
    })
  );
}

main().catch((err) => {
  console.error('MIGRATE_FAILED', String(err && err.message ? err.message : err).slice(0, 500));
  process.exit(1);
});
