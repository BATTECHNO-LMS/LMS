'use strict';

/**
 * Production/Docker entry: verify that every repository migration is already applied,
 * then start the API. Startup never runs migrations; use scripts/release-migrate.js.
 */
const path = require('path');
const { summarizeHistory } = require('./lib/releaseMigrations');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function assertMigrationsApplied() {
  const url = String(process.env.DATABASE_URL || '').trim();
  if (!url) throw new Error('DATABASE_URL is required');
  if (process.env.NODE_ENV !== 'production') {
    throw new Error('start-production requires NODE_ENV=production; use npm run dev locally');
  }
  const { PrismaClient } = require('@prisma/client');
  const client = new PrismaClient({ datasources: { db: { url } } });
  try {
    const rows = await client.$queryRawUnsafe(
      'SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"'
    );
    const { failed, pending } = summarizeHistory(rows);
    if (failed.length) throw new Error(`failed migrations present: ${failed.join(', ')}`);
    if (pending.length) {
      throw new Error(
        `${pending.length} pending migration(s): ${pending.map((m) => m.name).join(', ')}. ` +
          'Run the controlled release migration step before starting this revision.'
      );
    }
  } finally {
    await client.$disconnect();
  }
}

async function main() {
  const attempts = 5;
  for (let attempt = 1; ; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await assertMigrationsApplied();
      break;
    } catch (err) {
      const transient = /P1001|P1017|Can't reach database|timed out/i.test(`${err.code} ${err.message}`);
      if (!transient || attempt >= attempts) throw err;
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
  // eslint-disable-next-line no-console
  console.log('[start] migration history verified');
  require('../src/server');
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(`[start] refusing to start API: ${err.message}`);
  process.exit(1);
});
