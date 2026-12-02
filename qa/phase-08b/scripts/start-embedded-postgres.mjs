/**
 * Start disposable Phase 8B PostgreSQL (embedded binaries — Docker unavailable on host).
 * Binds 127.0.0.1:55432 only. Synthetic credentials. Creates ownership marker + marker table.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import crypto from 'crypto';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RUNTIME = path.join(ROOT, 'runtime');
const DATA_DIR = path.join(ROOT, 'pgdata');
const STATE_DIR = path.join(ROOT, 'state');
const require = createRequire(import.meta.url);
const guard = require('./phase8bGuard.cjs');

const PORT = guard.APPROVED_PORT;
const DB = guard.APPROVED_DB;
const USER = 'phase8b_test';

async function main() {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });

  const runId = crypto.randomBytes(8).toString('hex');
  const envPathExisting = path.join(STATE_DIR, 'phase8b.env');
  const alreadyInit = fs.existsSync(path.join(DATA_DIR, 'PG_VERSION'));

  // Reuse synthetic password from prior disposable run when pgdata already exists.
  // Generating a new password against persistent cluster data fails authentication.
  let password = guard.generateSyntheticPassword();
  if (alreadyInit && fs.existsSync(envPathExisting)) {
    const envText = fs.readFileSync(envPathExisting, 'utf8');
    const m = envText.match(/^DATABASE_URL=(.+)$/m);
    if (m) {
      try {
        const u = new URL(m[1].trim());
        if (u.password) password = decodeURIComponent(u.password);
      } catch {
        /* keep generated password; start may fail and surface START_FAILED */
      }
    }
  }
  const markerPath = guard.createOwnershipMarker(STATE_DIR, runId);

  // Dynamic import of ESM embedded-postgres from runtime node_modules
  const EmbeddedPostgres = (await import(pathToFileURL(path.join(RUNTIME, 'node_modules/embedded-postgres/dist/index.js')).href)).default;

  const pg = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: USER,
    password,
    port: PORT,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: () => {},
    onError: (msg) => {
      // Avoid printing secrets; surface generic errors only
      const text = String(msg || '');
      if (!/password|DATABASE_URL/i.test(text)) process.stderr.write(`[pg] ${text.slice(0, 200)}\n`);
    },
  });

  if (!alreadyInit) {
    await pg.initialise();
  }
  await pg.start();

  // Ensure database exists
  try {
    await pg.createDatabase(DB);
  } catch (err) {
    const msg = String(err && err.message);
    if (!/already exists/i.test(msg)) throw err;
  }

  const client = pg.getPgClient();
  await client.connect();
  await client.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);
  await client.query(`
    CREATE TABLE IF NOT EXISTS ${guard.OWNERSHIP_MARKER} (
      id boolean PRIMARY KEY DEFAULT true,
      project text NOT NULL,
      run_id text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await client.query(`DELETE FROM ${guard.OWNERSHIP_MARKER}`);
  await client.query(
    `INSERT INTO ${guard.OWNERSHIP_MARKER} (id, project, run_id) VALUES (true, $1, $2)`,
    ['eprojecto-phase8b', runId]
  );
  const ver = await client.query('SHOW server_version');
  await client.end();

  const databaseUrl = `postgresql://${USER}:${encodeURIComponent(password)}@127.0.0.1:${PORT}/${DB}`;
  const envPath = path.join(STATE_DIR, 'phase8b.env');
  const envBody = [
    'NODE_ENV=test',
    'EPROJECTO_PHASE8B_INTEGRATION=1',
    'BATTECHNO_SKIP_DOTENV=1',
    'EPROJECTO_SKIP_DOTENV=1',
    'ALLOW_TEST_DB_WRITES=true',
    `EPROJECTO_PHASE8B_RUN_ID=${runId}`,
    `EPROJECTO_PHASE8B_MARKER_FILE=${markerPath.replace(/\\/g, '/')}`,
    `TEST_DATABASE_URL=${databaseUrl}`,
    `DATABASE_URL=${databaseUrl}`,
    `DIRECT_URL=${databaseUrl}`,
    'JWT_SECRET=phase8b-local-jwt-secret-do-not-use-in-prod-0123456789abcdef',
    'MFA_ENABLED=true',
    'MFA_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    'STORAGE_BACKEND=local',
    `UPLOAD_DIR=${path.join(ROOT, 'uploads').replace(/\\/g, '/')}`,
    'EMAIL_PROVIDER=capture',
    'RESEND_API_KEY=',
    'DISABLE_BACKGROUND_JOBS=1',
    'DISABLE_SCHEDULED_JOBS=1',
    'CORS_ORIGINS=http://127.0.0.1:5173,http://127.0.0.1:4173',
    'PUBLIC_BASE_URL=http://127.0.0.1:4008',
    'APP_PUBLIC_URL=http://127.0.0.1:5173',
    'PORT=4008',
  ].join('\n');

  fs.writeFileSync(envPath, envBody + '\n', { mode: 0o600 });
  // gitignore state
  fs.writeFileSync(
    path.join(STATE_DIR, '.gitignore'),
    '*\n!.gitignore\n!ownership-marker.json\n'
  );

  const pidPath = path.join(STATE_DIR, 'postgres.pid.json');
  fs.writeFileSync(
    pidPath,
    JSON.stringify(
      {
        runId,
        port: PORT,
        database: DB,
        pgVersion: ver.rows[0].server_version,
        markerPath,
        envPath,
        startedAt: new Date().toISOString(),
        transport: 'embedded-postgres',
        docker: 'UNAVAILABLE_ON_HOST',
        note: 'Credentials live only in phase8b.env (gitignored). Do not print.',
      },
      null,
      2
    )
  );

  // Keep process alive
  console.log(
    JSON.stringify({
      status: 'STARTED',
      redactedUrl: guard.redactUrl(databaseUrl),
      pgVersion: ver.rows[0].server_version,
      port: PORT,
      database: DB,
      runId,
      envPath,
      markerPath,
      transport: 'embedded-postgres',
      docker: 'UNAVAILABLE_ON_HOST',
    })
  );

  const stop = async () => {
    try {
      await pg.stop();
    } catch {
      /* */
    }
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  // Persist handle via interval so GC doesn't stop
  setInterval(() => {}, 60_000);
}

main().catch((err) => {
  console.error('START_FAILED', String(err && err.message ? err.message : err).slice(0, 400));
  process.exit(1);
});
