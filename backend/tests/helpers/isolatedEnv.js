'use strict';

/**
 * Isolated backend test environment — fail-closed against production Neon / secrets.
 *
 * Call applyIsolatedEnv() BEFORE requiring backend/src modules that load config/env.js.
 * Production DATABASE_URL from backend/.env must never be loaded (EPROJECTO_ISOLATED_TEST skips dotenv).
 */

const path = require('path');
const net = require('net');

const NEON_HOST_PATTERN = /\.neon\.tech(?::\d+)?(?:\/|$)/i;
const PRODUCTIONISH_HOST_PATTERN =
  /neon\.tech|amazonaws\.com|azure\.com|digitalocean\.com|supabase\.co|railway\.app/i;

const SYNTHETIC = Object.freeze({
  NODE_ENV: 'test',
  EPROJECTO_ISOLATED_TEST: '1',
  BATTECHNO_SKIP_DOTENV: '1',
  EPROJECTO_SKIP_DOTENV: '1',
  // Non-empty synthetic URL that is never contacted — Prisma must be mocked before use.
  DATABASE_URL: 'postgresql://isolated_test:isolated_test@127.0.0.1:1/eprojecto_isolated_never_connect',
  JWT_SECRET: 'isolated-test-jwt-secret-do-not-use-in-prod-0123456789abcdef',
  JWT_REFRESH_SECRET: 'isolated-test-refresh-secret-do-not-use-in-prod-0123456789abcdef',
  SESSION_SECRET: 'isolated-test-session-secret-do-not-use-in-prod',
  CORS_ORIGIN: 'http://127.0.0.1:9',
  UPLOAD_DIR: path.join(require('os').tmpdir(), 'eprojecto-isolated-uploads'),
  EMAIL_PROVIDER: 'mock',
  RESEND_API_KEY: '',
  SMTP_HOST: '',
  SMTP_PASS: '',
  STORAGE_DRIVER: 'local',
  DISABLE_BACKGROUND_JOBS: '1',
  DISABLE_SCHEDULED_JOBS: '1',
});

let applied = false;
let netGuardInstalled = false;
const originalCreateConnection = net.createConnection;
const originalConnect = net.Socket.prototype.connect;

function isForbiddenDatabaseUrl(url) {
  if (!url || typeof url !== 'string') return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (NEON_HOST_PATTERN.test(trimmed)) return true;
  if (PRODUCTIONISH_HOST_PATTERN.test(trimmed) && !/127\.0\.0\.1|localhost/.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Rejects production-like DATABASE_URL values without opening a socket.
 * @param {string} [url]
 * @returns {{ ok: boolean, reason?: string }}
 */
function assertSafeDatabaseUrl(url = process.env.DATABASE_URL) {
  if (!url || !String(url).trim()) {
    return { ok: false, reason: 'DATABASE_URL_EMPTY' };
  }
  if (NEON_HOST_PATTERN.test(url)) {
    return { ok: false, reason: 'NEON_HOST_BLOCKED' };
  }
  if (PRODUCTIONISH_HOST_PATTERN.test(url) && !/127\.0\.0\.1|localhost/.test(url)) {
    return { ok: false, reason: 'PRODUCTIONISH_HOST_BLOCKED' };
  }
  if (!/^postgresql:\/\//i.test(url) && !/^postgres:\/\//i.test(url)) {
    return { ok: false, reason: 'UNSUPPORTED_SCHEME' };
  }
  return { ok: true };
}

/**
 * Apply synthetic env and mark process as isolated. Idempotent.
 */
function applyIsolatedEnv(overrides = {}) {
  for (const key of [
    'DIRECT_URL',
    'AI_PROVIDER',
    'OPENAI_API_KEY',
    'GEMINI_API_KEY',
    'R2_ACCESS_KEY_ID',
    'R2_SECRET_ACCESS_KEY',
    'GITHUB_READ_TOKEN',
    'YOUTUBE_API_KEY',
    'FT_AI_EVAL_ALLOW_LIVE_PROVIDER',
    'EPROJECTO_PRODUCTION_MAINTENANCE_SCRIPT',
  ]) {
    delete process.env[key];
  }
  process.env.STORAGE_BACKEND = 'local';
  Object.assign(process.env, SYNTHETIC, overrides);
  process.env.EPROJECTO_ISOLATED_TEST = '1';
  process.env.BATTECHNO_SKIP_DOTENV = '1';
  applied = true;
  return { ...SYNTHETIC, ...overrides };
}

function isIsolated() {
  return applied || process.env.EPROJECTO_ISOLATED_TEST === '1';
}

/**
 * Optional runtime guard: block outbound TCP to Neon hosts if something tries to connect.
 * Does not replace mocking Prisma — defensive only for isolation proofs.
 */
function installNetworkGuard() {
  if (netGuardInstalled) return;
  netGuardInstalled = true;

  function rejectIfNeon(args) {
    const joined = args
      .map((a) => {
        if (typeof a === 'string') return a;
        if (a && typeof a === 'object') {
          return [a.host, a.hostname, a.path, a.servername].filter(Boolean).join(' ');
        }
        return '';
      })
      .join(' ');
    if (NEON_HOST_PATTERN.test(joined) || /\.neon\.tech/i.test(joined)) {
      const err = new Error(
        'EPROJECTO_ISOLATED_TEST: blocked outbound connection to Neon host (negative control)'
      );
      err.code = 'EPROJECTO_ISOLATION_BLOCKED';
      throw err;
    }
  }

  net.createConnection = function guardedCreateConnection(...args) {
    rejectIfNeon(args);
    return originalCreateConnection.apply(this, args);
  };

  net.Socket.prototype.connect = function guardedConnect(...args) {
    rejectIfNeon(args);
    return originalConnect.apply(this, args);
  };
}

function restoreNetworkGuard() {
  if (!netGuardInstalled) return;
  net.createConnection = originalCreateConnection;
  net.Socket.prototype.connect = originalConnect;
  netGuardInstalled = false;
}

/**
 * Create a minimal Prisma-shaped mock for unit tests.
 */
function createMockPrisma(overrides = {}) {
  const handler = {
    get(_t, prop) {
      if (prop in overrides) return overrides[prop];
      if (prop === '$transaction') {
        return async (fnOrArr) => {
          if (typeof fnOrArr === 'function') return fnOrArr(createMockPrisma(overrides));
          if (Array.isArray(fnOrArr)) return Promise.all(fnOrArr);
          return [];
        };
      }
      if (prop === '$connect' || prop === '$disconnect' || prop === '$queryRaw') {
        return async () => {
          throw new Error('EPROJECTO_ISOLATED_TEST: real Prisma I/O is blocked');
        };
      }
      return new Proxy(
        {},
        {
          get() {
            return async () => {
              throw new Error(`EPROJECTO_ISOLATED_TEST: unmocked Prisma.${String(prop)} call`);
            };
          },
        }
      );
    },
  };
  return new Proxy({}, handler);
}

module.exports = {
  SYNTHETIC,
  NEON_HOST_PATTERN,
  applyIsolatedEnv,
  isIsolated,
  assertSafeDatabaseUrl,
  isForbiddenDatabaseUrl,
  installNetworkGuard,
  restoreNetworkGuard,
  createMockPrisma,
};
