/**
 * Load Phase 8B env into process.env without printing secrets.
 * Must be required before Prisma / app modules.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { assertPhase8bSafe } = require('./phase8bGuard.cjs');

const ENV_PATH = path.join(__dirname, '..', 'state', 'phase8b.env');

function loadPhase8bEnv() {
  if (!fs.existsSync(ENV_PATH)) {
    throw new Error('phase8b.env missing — start embedded postgres first');
  }
  const text = fs.readFileSync(ENV_PATH, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq);
    const val = trimmed.slice(eq + 1);
    process.env[key] = val;
  }
  // Never load backend/.env
  process.env.BATTECHNO_SKIP_DOTENV = '1';
  process.env.EPROJECTO_SKIP_DOTENV = '1';
  process.env.EPROJECTO_PHASE8B_INTEGRATION = '1';
  return assertPhase8bSafe(process.env);
}

module.exports = { loadPhase8bEnv, ENV_PATH };
