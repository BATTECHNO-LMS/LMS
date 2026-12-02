'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const {
  applyIsolatedEnv,
  assertSafeDatabaseUrl,
  isForbiddenDatabaseUrl,
  installNetworkGuard,
  restoreNetworkGuard,
  NEON_HOST_PATTERN,
} = require('./helpers/isolatedEnv');

describe('isolated backend environment — negative control', () => {
  before(() => {
    applyIsolatedEnv();
    installNetworkGuard();
  });

  after(() => {
    restoreNetworkGuard();
  });

  it('rejects Neon DATABASE_URL without contacting production', () => {
    const neonUrl =
      'postgresql://user:pass@ep-example-123456.us-east-2.aws.neon.tech/neondb?sslmode=require';
    assert.equal(isForbiddenDatabaseUrl(neonUrl), true);
    const result = assertSafeDatabaseUrl(neonUrl);
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'NEON_HOST_BLOCKED');
    assert.match(neonUrl, NEON_HOST_PATTERN);
  });

  it('accepts synthetic loopback DATABASE_URL used by the harness', () => {
    const result = assertSafeDatabaseUrl(process.env.DATABASE_URL);
    assert.equal(result.ok, true);
    assert.match(process.env.DATABASE_URL, /127\.0\.0\.1/);
  });

  it('skips dotenv so backend/.env Neon URL is not loaded into process.env', () => {
    assert.equal(process.env.EPROJECTO_ISOLATED_TEST, '1');
    assert.equal(process.env.BATTECHNO_SKIP_DOTENV, '1');
    // Requiring env after isolation must not replace synthetic DATABASE_URL with Neon.
    // Clear module cache for env only if previously loaded without skip (fresh process in npm test).
    const before = process.env.DATABASE_URL;
    // eslint-disable-next-line global-require
    require('../src/config/env');
    assert.equal(process.env.DATABASE_URL, before);
    assert.doesNotMatch(process.env.DATABASE_URL || '', /\.neon\.tech/i);
  });

  it('network guard throws before any Neon TCP connect', () => {
    const net = require('net');
    assert.throws(
      () =>
        net.createConnection({
          host: 'ep-blocked-example.us-east-2.aws.neon.tech',
          port: 5432,
        }),
      (err) => err && err.code === 'EPROJECTO_ISOLATION_BLOCKED'
    );
  });
});
