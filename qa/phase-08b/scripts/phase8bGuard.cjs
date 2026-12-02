/**
 * Phase 8B fail-closed guard — permits ONLY the disposable local test database.
 * Does not weaken Phase 5 mock-only isolation (EPROJECTO_ISOLATED_TEST).
 * Never logs credentials.
 */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const APPROVED_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const APPROVED_DB = 'eprojecto_phase8b_test';
const APPROVED_PORT = 55432;
const OWNERSHIP_MARKER = 'eprojecto_phase8b_ownership';
const MODE_FLAG = 'EPROJECTO_PHASE8B_INTEGRATION';

function redactUrl(raw) {
  try {
    const u = new URL(String(raw));
    return `${u.protocol}//${u.hostname}:${u.port || ''}${u.pathname}`;
  } catch {
    return '[unparseable]';
  }
}

function parseUrl(raw) {
  if (!raw || !String(raw).trim()) return { ok: false, reason: 'EMPTY' };
  let u;
  try {
    u = new URL(String(raw).trim());
  } catch {
    return { ok: false, reason: 'INVALID_URL' };
  }
  const proto = (u.protocol || '').toLowerCase();
  if (proto !== 'postgres:' && proto !== 'postgresql:') {
    return { ok: false, reason: 'BAD_PROTOCOL' };
  }
  return {
    ok: true,
    hostname: (u.hostname || '').toLowerCase(),
    port: Number(u.port || 5432),
    database: (u.pathname || '').replace(/^\//, '').split('?')[0],
    username: decodeURIComponent(u.username || ''),
  };
}

/**
 * Static validation before any TCP connect / Prisma client construction.
 * @param {NodeJS.ProcessEnv} [env]
 */
function assertPhase8bSafe(env = process.env) {
  if (env.EPROJECTO_ISOLATED_TEST === '1' && env[MODE_FLAG] !== '1') {
    throw new Error('Phase8B blocked: mock isolation mode active without PHASE8B integration flag');
  }
  if (env[MODE_FLAG] !== '1') {
    throw new Error('Phase8B blocked: missing EPROJECTO_PHASE8B_INTEGRATION=1');
  }
  if (env.BATTECHNO_SKIP_DOTENV !== '1' && env.EPROJECTO_SKIP_DOTENV !== '1') {
    throw new Error('Phase8B blocked: dotenv skip flags required (must not load production .env)');
  }
  if (String(env.NODE_ENV || '') !== 'test') {
    throw new Error('Phase8B blocked: NODE_ENV must be exactly "test"');
  }
  if (env.ALLOW_TEST_DB_WRITES !== 'true') {
    throw new Error('Phase8B blocked: ALLOW_TEST_DB_WRITES must be exactly "true"');
  }
  if (env.ALLOW_NEON_TEST_DATABASE === 'true') {
    throw new Error('Phase8B blocked: ALLOW_NEON_TEST_DATABASE must not be true');
  }
  if (env.ALLOW_REMOTE_TEST_DATABASE === 'true') {
    throw new Error('Phase8B blocked: ALLOW_REMOTE_TEST_DATABASE must not be true for local Phase 8B');
  }

  const markerPath = env.EPROJECTO_PHASE8B_MARKER_FILE;
  if (!markerPath || !fs.existsSync(markerPath)) {
    throw new Error('Phase8B blocked: missing ownership marker file');
  }
  let marker;
  try {
    marker = JSON.parse(fs.readFileSync(markerPath, 'utf8'));
  } catch {
    throw new Error('Phase8B blocked: ownership marker unreadable');
  }
  if (marker.project !== 'eprojecto-phase8b' || marker.database !== APPROVED_DB) {
    throw new Error('Phase8B blocked: ownership marker mismatch');
  }
  if (marker.runId !== env.EPROJECTO_PHASE8B_RUN_ID) {
    throw new Error('Phase8B blocked: ownership marker runId mismatch');
  }

  const testUrl = env.TEST_DATABASE_URL || env.DATABASE_URL;
  const parsed = parseUrl(testUrl);
  if (!parsed.ok) throw new Error(`Phase8B blocked: DATABASE_URL ${parsed.reason}`);
  if (!APPROVED_HOSTS.has(parsed.hostname)) {
    throw new Error('Phase8B blocked: hostname not approved loopback');
  }
  if (parsed.port !== APPROVED_PORT) {
    throw new Error(`Phase8B blocked: port must be ${APPROVED_PORT}`);
  }
  if (parsed.database !== APPROVED_DB) {
    throw new Error(`Phase8B blocked: database name must be ${APPROVED_DB}`);
  }
  if (/\.neon\.tech|amazonaws\.com|azure\.com|supabase\.co/i.test(String(testUrl))) {
    throw new Error('Phase8B blocked: production-shaped host detected before connect');
  }
  if (parsed.username !== 'phase8b_test') {
    throw new Error('Phase8B blocked: unexpected synthetic username');
  }

  // Point Prisma at the approved URL
  env.DATABASE_URL = testUrl;
  env.TEST_DATABASE_URL = testUrl;
  env.DIRECT_URL = testUrl;
  env.BATTECHNO_TEST_DB_URL_APPLIED = 'true';
  env.EPROJECTO_PHASE8B_OWNERSHIP = OWNERSHIP_MARKER;

  return {
    ok: true,
    redacted: redactUrl(testUrl),
    markerRunId: marker.runId,
    ownership: OWNERSHIP_MARKER,
  };
}

function createOwnershipMarker(dir, runId) {
  const markerPath = path.join(dir, 'ownership-marker.json');
  const payload = {
    project: 'eprojecto-phase8b',
    database: APPROVED_DB,
    port: APPROVED_PORT,
    runId,
    createdAt: new Date().toISOString(),
    note: 'Synthetic disposable Phase 8B only — never production',
  };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(markerPath, JSON.stringify(payload, null, 2));
  return markerPath;
}

function generateSyntheticPassword() {
  return `p8b_${crypto.randomBytes(18).toString('base64url')}`;
}

module.exports = {
  APPROVED_DB,
  APPROVED_PORT,
  OWNERSHIP_MARKER,
  MODE_FLAG,
  assertPhase8bSafe,
  createOwnershipMarker,
  generateSyntheticPassword,
  redactUrl,
  parseUrl,
};
