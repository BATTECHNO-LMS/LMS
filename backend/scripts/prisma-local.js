'use strict';

/** Run Prisma CLI commands only against a local isolated database. */
const path = require('path');
const { spawnSync } = require('child_process');
const { assertLocalDatabase } = require('../src/config/databaseGuard');

const backendRoot = path.join(__dirname, '..');
require('dotenv').config({ path: path.join(backendRoot, '.env') });

try {
  assertLocalDatabase(process.env.DATABASE_URL);
  if (process.env.DIRECT_URL) assertLocalDatabase(process.env.DIRECT_URL, 'DIRECT_URL');
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const result = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), ...process.argv.slice(2)], {
  cwd: backendRoot,
  stdio: 'inherit',
  env: process.env,
});
process.exit(result.status ?? 1);
