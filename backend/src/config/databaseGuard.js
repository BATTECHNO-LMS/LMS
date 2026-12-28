'use strict';

/**
 * Fail-closed database target guard.
 *
 * Only the production server entrypoint may open a remote database. Development,
 * test, seed and maintenance processes must target a loopback PostgreSQL server.
 * Error messages never include credentials or full connection strings.
 */

const path = require('path');

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const UNCONFIGURED_LOCAL_URL = 'postgresql://unconfigured:unconfigured@127.0.0.1:1/eprojecto_unconfigured';

function parseTarget(raw) {
  const value = String(raw || '').trim();
  if (!value) return { ok: false, reason: 'DATABASE_URL_EMPTY' };
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return { ok: false, reason: 'DATABASE_URL_INVALID' };
  }
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    return { ok: false, reason: 'DATABASE_URL_SCHEME' };
  }
  // libpq-style host overrides in the query string could redirect a loopback URL.
  for (const key of ['host', 'hostaddr', 'service']) {
    if (parsed.searchParams.has(key)) return { ok: false, reason: 'DATABASE_URL_HOST_OVERRIDE' };
  }
  const host = parsed.hostname.toLowerCase();
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (!host) return { ok: false, reason: 'DATABASE_URL_HOST_MISSING' };
  return { ok: true, host, database, loopback: LOOPBACK_HOSTS.has(host) };
}

function isTestProcess(env = process.env, argv = process.argv, execArgv = process.execArgv) {
  if (String(env.NODE_ENV || '').trim() === 'test') return true;
  if (env.NODE_TEST_CONTEXT) return true;
  if (env.EPROJECTO_ISOLATED_TEST === '1') return true;
  if (env.BATTECHNO_TEST_DB_URL_APPLIED === 'true') return true;
  if (execArgv.some((arg) => arg === '--test' || arg.startsWith('--test-'))) return true;
  const entry = String(argv[1] || '').replace(/\\/g, '/');
  return /\/tests\//.test(entry) || /\.test\.[cm]?js$/.test(entry);
}

function isSeedProcess(argv = process.argv) {
  const entry = path.basename(String(argv[1] || '').replace(/\\/g, '/')).toLowerCase();
  return /^seed([-.].*)?\.js$/.test(entry) || entry.startsWith('cleanup-');
}

function isProductionServer(env = process.env, argv = process.argv, execArgv = process.execArgv) {
  if (String(env.NODE_ENV || '').trim() !== 'production') return false;
  if (isTestProcess(env, argv, execArgv) || isSeedProcess(argv)) return false;
  if (execArgv.some((arg) => arg === '--watch' || arg.startsWith('--watch'))) return false;
  const entry = String(argv[1] || '').replace(/\\/g, '/');
  if (/(^|\/)scripts\/start-production\.js$/.test(entry) || /(^|\/)src\/server\.js$/.test(entry)) return true;
  // A production maintenance script must be named explicitly by the operator.
  const maintenance = String(env.EPROJECTO_PRODUCTION_MAINTENANCE_SCRIPT || '').trim();
  return Boolean(maintenance) && /(^|\/)scripts\//.test(entry) && path.posix.basename(entry) === maintenance;
}

function guardError(reason) {
  const err = new Error(
    `Database connection refused (${reason}). Development, test and seed processes must use a local isolated PostgreSQL database.`
  );
  err.code = 'DATABASE_GUARD_REFUSED';
  err.reason = reason;
  return err;
}

function assertLocalDatabase(raw, label = 'DATABASE_URL') {
  const target = parseTarget(raw);
  if (!target.ok) throw guardError(`${label}:${target.reason}`);
  if (!target.loopback) throw guardError(`${label}:NON_LOCAL_HOST`);
  if (!target.database) throw guardError(`${label}:DATABASE_NAME_MISSING`);
  return target;
}

/**
 * Resolve the URL the shared Prisma client may use.
 * Non-production processes never fall through to Prisma's implicit .env loading.
 */
function resolveGuardedDatabaseUrl(env = process.env, argv = process.argv, execArgv = process.execArgv) {
  const raw = String(env.DATABASE_URL || '').trim();
  if (isProductionServer(env, argv, execArgv)) return raw;
  if (!raw) return UNCONFIGURED_LOCAL_URL;
  assertLocalDatabase(raw);
  return raw;
}

/** Verify the connected server is the expected local database before serving traffic. */
async function verifyLocalDatabaseConnection(prisma, raw) {
  const target = assertLocalDatabase(raw);
  const [row] = await prisma.$queryRawUnsafe(
    `SELECT current_database() AS db, inet_server_addr()::text AS addr,
            current_setting('neon.tenant_id', true) AS neon_tenant`
  );
  if (!row || row.db !== target.database) throw guardError('DATABASE_NAME_MISMATCH');
  if (row.neon_tenant) throw guardError('NEON_SERVER_DETECTED');
  return { database: row.db, host: target.host };
}

module.exports = {
  UNCONFIGURED_LOCAL_URL,
  parseTarget,
  isTestProcess,
  isSeedProcess,
  isProductionServer,
  assertLocalDatabase,
  resolveGuardedDatabaseUrl,
  verifyLocalDatabaseConnection,
};
