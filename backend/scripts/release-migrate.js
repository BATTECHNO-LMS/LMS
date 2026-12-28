'use strict';

/**
 * Controlled release migration runner.
 *
 *   node scripts/release-migrate.js plan
 *   RELEASE_MIGRATION_DIGEST=<digest> RELEASE_MIGRATION_HOST=<host> node scripts/release-migrate.js apply
 *
 * `plan` is read-only. `apply` requires the digest of the exact pending set and the
 * target host, so an unreviewed or changed migration sequence cannot run.
 * Prisma's own advisory lock serializes concurrent deploy attempts on the direct URL.
 */
const path = require('path');
const { spawnSync } = require('child_process');
const { summarizeHistory, planDigest, resolveDirectUrl, hostOf } = require('./lib/releaseMigrations');

// Capture the operator-supplied target before Prisma can load backend/.env.
const explicitUrl = resolveDirectUrl(process.env);
const { PrismaClient } = require('@prisma/client');

const backendRoot = path.join(__dirname, '..');

async function readHistory(url) {
  const client = new PrismaClient({ datasources: { db: { url } } });
  try {
    return await client.$queryRawUnsafe(
      'SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at'
    );
  } finally {
    await client.$disconnect();
  }
}

function withTimeouts(url) {
  const parsed = new URL(url);
  const lock = Number(process.env.RELEASE_LOCK_TIMEOUT_MS) || 10000;
  const statement = Number(process.env.RELEASE_STATEMENT_TIMEOUT_MS) || 120000;
  parsed.searchParams.set('options', `-c lock_timeout=${lock} -c statement_timeout=${statement}`);
  return parsed.toString();
}

async function main() {
  const mode = process.argv[2];
  if (!['plan', 'apply'].includes(mode)) throw new Error('usage: release-migrate.js plan|apply');
  const url = explicitUrl;
  if (!url) throw new Error('DATABASE_URL or DIRECT_URL must be provided explicitly');
  const host = hostOf(url);
  const before = summarizeHistory(await readHistory(url));
  const digest = planDigest(before.pending);
  console.log(JSON.stringify({ host, applied: before.applied, failed: before.failed, pending: before.pending, digest }, null, 2));
  if (before.failed.length) throw new Error('failed migrations must be resolved first');
  if (mode === 'plan' || !before.pending.length) return;

  if (process.env.RELEASE_MIGRATION_DIGEST !== digest) throw new Error('RELEASE_MIGRATION_DIGEST does not match the pending plan');
  if (process.env.RELEASE_MIGRATION_HOST !== host) throw new Error('RELEASE_MIGRATION_HOST does not match the target host');

  const migrateUrl = withTimeouts(url);
  const options = {
    cwd: backendRoot,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: migrateUrl, DIRECT_URL: migrateUrl },
  };
  const prismaCli = require.resolve('prisma/build/index.js');
  const result = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], options);
  const after = summarizeHistory(await readHistory(url));
  console.log(JSON.stringify({ exit: result.status, applied: after.applied, failed: after.failed, remaining: after.pending.map((m) => m.name) }, null, 2));
  if (result.status !== 0 || after.failed.length || after.pending.length) {
    throw new Error('migration run did not complete; stop the release and inspect');
  }
}

main().catch((err) => {
  console.error(`[release-migrate] ${String(err.message).replace(/postgres(ql)?:\/\/\S+/gi, '<redacted>')}`);
  process.exit(1);
});
