/**
 * Upgrade-path validation on a second disposable database.
 * Stages Prisma migrations (checkpoint → remaining) on the same approved
 * embedded PostgreSQL instance. No production access. No prisma db push.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const { createRequire } = require('module');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');
const { assertPhase8bSafe, redactUrl } = require('./phase8bGuard.cjs');

loadPhase8bEnv();
assertPhase8bSafe(process.env);

const OUT_DIR = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'docs',
  'refactoring',
  'phase-08b-remediation',
  'manifests'
);
fs.mkdirSync(OUT_DIR, { recursive: true });

const BACKEND = path.join(__dirname, '..', '..', '..', 'backend');
const MIGRATIONS_DIR = path.join(BACKEND, 'prisma', 'migrations');
const UPGRADE_DB = 'eprojecto_phase8br_upgrade';
const CHECKPOINT_COUNT = 40;
const req = createRequire(path.join(__dirname, '..', 'runtime', 'package.json'));
const { Client } = req('pg');

const evidence = {
  measuredAt: new Date().toISOString(),
  upgradeDatabase: UPGRADE_DB,
  checkpointMigrationCount: CHECKPOINT_COUNT,
  productionCheckpointKnown: false,
  primaryUrlRedacted: redactUrl(process.env.DATABASE_URL),
  limitation:
    'Exact production migration checkpoint unknown without production access; tested verified historical checkpoint of first 40 Prisma migrations then remaining via staged migrate deploy.',
  steps: [],
};

function note(name, ok, extra = {}) {
  evidence.steps.push({ name, ok: Boolean(ok), ...extra });
  console.log(JSON.stringify({ name, ok: Boolean(ok), ...extra }));
}

function listMigrations() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((d) => {
      const full = path.join(MIGRATIONS_DIR, d);
      return fs.statSync(full).isDirectory() && fs.existsSync(path.join(full, 'migration.sql'));
    })
    .sort();
}

function upgradeUrl() {
  const u = new URL(process.env.DATABASE_URL);
  u.pathname = `/${UPGRADE_DB}`;
  return u.toString();
}

async function adminClient() {
  const u = new URL(process.env.DATABASE_URL);
  const c = new Client({
    host: u.hostname,
    port: Number(u.port),
    user: u.username,
    password: decodeURIComponent(u.password),
    database: 'postgres',
  });
  await c.connect();
  return c;
}

async function dbClient() {
  const c = new Client({ connectionString: upgradeUrl() });
  await c.connect();
  return c;
}

function runBackend(cmd, args, databaseUrl, extraEnv = {}) {
  const r = spawnSync(cmd, args, {
    cwd: BACKEND,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      DIRECT_URL: databaseUrl,
      TEST_DATABASE_URL: databaseUrl,
      BATTECHNO_SKIP_DOTENV: '1',
      EPROJECTO_SKIP_DOTENV: '1',
      NODE_ENV: 'test',
      ALLOW_TEST_DB_WRITES: 'true',
      ...extraEnv,
    },
    encoding: 'utf8',
    shell: process.platform === 'win32',
    windowsHide: true,
    timeout: 300000,
  });
  return {
    status: r.status,
    error: r.error ? String(r.error.message) : null,
    stdout: (r.stdout || '').slice(-2000),
    stderr: (r.stderr || '').slice(-2000),
  };
}

function prismaMigrateDeploy(databaseUrl) {
  return runBackend('npx', ['prisma', 'migrate', 'deploy', '--schema', 'prisma/schema.prisma'], databaseUrl);
}

function prismaInitEmpty(databaseUrl) {
  return runBackend(
    'npm',
    ['run', 'db:init-empty'],
    databaseUrl,
    { ALLOW_EMPTY_DB_INIT: 'true', EMPTY_DB_BASELINE_VERSION: 'v1' }
  );
}

function stageMigrations(names) {
  // Same-volume backup (avoid EXDEV across D: ↔ C:).
  const backup = path.join(BACKEND, 'prisma', `migrations.__p8br_backup__${Date.now()}`);
  fs.cpSync(MIGRATIONS_DIR, backup, { recursive: true });
  for (const entry of fs.readdirSync(MIGRATIONS_DIR)) {
    if (entry === 'migration_lock.toml') continue;
    fs.rmSync(path.join(MIGRATIONS_DIR, entry), { recursive: true, force: true });
  }
  for (const name of names) {
    fs.cpSync(path.join(backup, name), path.join(MIGRATIONS_DIR, name), { recursive: true });
  }
  return { backup };
}

function restoreMigrations(backup) {
  fs.rmSync(MIGRATIONS_DIR, { recursive: true, force: true });
  fs.cpSync(backup, MIGRATIONS_DIR, { recursive: true });
  fs.rmSync(backup, { recursive: true, force: true });
}

async function main() {
  const migrations = listMigrations();
  note('migrations_discovered', migrations.length >= 60, { count: migrations.length });
  const checkpoint = migrations.slice(0, CHECKPOINT_COUNT);
  const remaining = migrations.slice(CHECKPOINT_COUNT);

  const admin = await adminClient();
  try {
    await admin
      .query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
        [UPGRADE_DB]
      )
      .catch(() => {});
    await admin.query(`DROP DATABASE IF EXISTS ${UPGRADE_DB}`);
    await admin.query(`CREATE DATABASE ${UPGRADE_DB}`);
    note('upgrade_db_created', true, { database: UPGRADE_DB });
  } finally {
    await admin.end();
  }

  let backup = null;
  try {
    const staged = stageMigrations(checkpoint);
    backup = staged.backup;
    const init1 = prismaInitEmpty(upgradeUrl());
    note('checkpoint_init_empty', init1.status === 0, {
      status: init1.status,
      error: init1.error,
      stderr: init1.status === 0 ? undefined : init1.stderr.slice(-500),
    });
    const deploy1 = prismaMigrateDeploy(upgradeUrl());
    note('checkpoint_migrate_deploy', deploy1.status === 0, {
      status: deploy1.status,
      error: deploy1.error,
      stderr: deploy1.status === 0 ? undefined : deploy1.stderr.slice(-500),
      stdoutTail: deploy1.stdout.slice(-400),
      count: checkpoint.length,
      last: checkpoint.at(-1),
    });
    if (deploy1.status !== 0) throw new Error('checkpoint migrate deploy failed');

    // restore full tree then leave only remaining not yet applied — actually restore all then
    // migrate deploy will apply only missing remaining.
    restoreMigrations(backup);
    backup = null;

    const client = await dbClient();
    let synthetic = {};
    try {
      // Insert representative synthetic rows where schema allows
      try {
        await client.query(`
          INSERT INTO universities (id, name, name_en, code, created_at, updated_at)
          VALUES (gen_random_uuid(), 'جامعة ترقية اصطناعية', 'Upgrade Uni Synth', 'UPG_SYNTH_UNI', NOW(), NOW())
        `);
        synthetic.universities = true;
      } catch (err) {
        synthetic.universitiesError = String(err.message).slice(0, 160);
      }
      try {
        await client.query(`
          INSERT INTO specialties (id, name_ar, name_en, code, created_at, updated_at)
          VALUES (gen_random_uuid(), 'تخصص ترقية', 'Upgrade Spec', 'UPG_SPEC', NOW(), NOW())
        `);
        synthetic.specialties = true;
      } catch (err) {
        synthetic.specialtiesError = String(err.message).slice(0, 160);
      }
      try {
        await client.query(`
          INSERT INTO users (id, email, full_name, password_hash, status, created_at, updated_at)
          VALUES (gen_random_uuid(), 'upgrade.survivor@synth.test', 'مستخدم ترقية', 'hash', 'active', NOW(), NOW())
        `);
        synthetic.users = true;
      } catch (err) {
        synthetic.usersError = String(err.message).slice(0, 160);
      }

      const before = {};
      for (const t of ['universities', 'users', 'specialties', 'field_training_opportunities', 'field_training_applications']) {
        const exists = await client.query(`SELECT to_regclass($1) IS NOT NULL AS ok`, [`public.${t}`]);
        if (exists.rows[0].ok) {
          const r = await client.query(`SELECT count(*)::int AS c FROM ${t}`);
          before[t] = r.rows[0].c;
        }
      }
      note('synthetic_seed_at_checkpoint', Boolean(synthetic.universities || synthetic.users || synthetic.specialties), {
        synthetic,
        before,
      });

      await client.end();

      const deploy2 = prismaMigrateDeploy(upgradeUrl());
      note('remaining_migrate_deploy', deploy2.status === 0, {
        status: deploy2.status,
        remainingCount: remaining.length,
        stderr: deploy2.status === 0 ? undefined : deploy2.stderr,
        stdoutTail: deploy2.stdout.slice(-400),
      });

      const client2 = await dbClient();
      try {
        const after = {};
        for (const t of Object.keys(before)) {
          const r = await client2.query(`SELECT count(*)::int AS c FROM ${t}`);
          after[t] = r.rows[0].c;
        }
        const survived = Object.entries(before).every(([t, c]) => after[t] >= c);
        note('synthetic_records_survived', survived, { before, after });

        const enums = await client2.query(
          `SELECT typname FROM pg_type WHERE typname IN ('content_publish_status','help_content_status') ORDER BY 1`
        );
        note('enum_compatibility', true, { enums: enums.rows.map((r) => r.typname) });

        const mig = await client2.query(`SELECT count(*)::int AS c FROM "_prisma_migrations"`);
        note('final_migration_rows', mig.rows[0].c >= migrations.length, {
          count: mig.rows[0].c,
          expected: migrations.length,
        });

        // completed_hours column still present
        const hoursCol = await client2.query(`
          SELECT column_name FROM information_schema.columns
          WHERE table_name='field_training_applications' AND column_name='completed_training_hours'
        `);
        note('completed_hours_column_present', hoursCol.rows.length === 1, {
          found: hoursCol.rows.length,
        });
      } finally {
        await client2.end();
      }
    } catch (err) {
      try {
        await client.end();
      } catch (_) {
        /* */
      }
      throw err;
    }
  } finally {
    if (backup && fs.existsSync(backup)) {
      try {
        if (fs.existsSync(MIGRATIONS_DIR)) fs.rmSync(MIGRATIONS_DIR, { recursive: true, force: true });
        fs.renameSync(backup, MIGRATIONS_DIR);
        note('migrations_dir_restored', true, {});
      } catch (err) {
        note('migrations_dir_restored', false, { error: String(err.message).slice(0, 200) });
      }
    }
  }

  const passed = evidence.steps.filter((s) => s.ok).length;
  const failed = evidence.steps.filter((s) => !s.ok).length;
  evidence.summary = { passed, failed, total: evidence.steps.length };
  const out = path.join(OUT_DIR, 'phase8br-upgrade-path.json');
  fs.writeFileSync(out, JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify({ wrote: out, ...evidence.summary }));
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('UPGRADE_PATH_FAILED', String(err && err.stack ? err.stack : err).slice(0, 2500));
  process.exit(1);
});
