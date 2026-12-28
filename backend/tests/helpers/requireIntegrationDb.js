/**
 * Integration preload / first-line require: load dotenv, then fail-closed
 * before any Prisma client is constructed against the app DATABASE_URL.
 *
 * Idempotent: safe to require from npm --require and again from test files.
 */
'use strict';

const crypto = require('crypto');

if (!globalThis.__battechnoIntegrationDbGuardApplied) {
  // Integration tests never read backend/.env; every value is explicit or synthetic.
  const { applyApprovedTestDatabaseUrl } = require('./testDatabaseGuard');
  applyApprovedTestDatabaseUrl(process.env);
  Object.assign(process.env, {
    EPROJECTO_SKIP_DOTENV: '1',
    RESEND_API_KEY: '',
    EMAIL_PROVIDER: 'mock',
    STORAGE_BACKEND: 'local',
    R2_ACCESS_KEY_ID: '',
    R2_SECRET_ACCESS_KEY: '',
    AI_PROVIDER: '',
    OPENAI_API_KEY: '',
    GEMINI_API_KEY: '',
    GITHUB_READ_TOKEN: '',
    YOUTUBE_API_KEY: '',
    FT_AI_EVAL_ALLOW_LIVE_PROVIDER: '',
  });
  delete process.env.DIRECT_URL;
  if (!process.env.JWT_SECRET) process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
  if (!process.env.MFA_ENCRYPTION_KEY) process.env.MFA_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
  globalThis.__battechnoIntegrationDbGuardApplied = true;
}

module.exports = { integrationDbReady: true };
