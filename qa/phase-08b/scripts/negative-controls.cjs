/**
 * Phase 8B negative-control safety tests — must reject before DNS/TCP to production.
 */
'use strict';

const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const { describe, it } = require('node:test');
const {
  assertPhase8bSafe,
  createOwnershipMarker,
  APPROVED_PORT,
  APPROVED_DB,
} = require('./phase8bGuard.cjs');

const STATE = path.join(__dirname, '..', 'state');
const runId = 'negctrl_test_run';

function baseEnv(overrides = {}) {
  // Use a dedicated negative-control marker file — never overwrite the live Phase 8B marker.
  const markerPath = createOwnershipMarker(path.join(STATE, 'negative-control'), runId);
  return {
    NODE_ENV: 'test',
    EPROJECTO_PHASE8B_INTEGRATION: '1',
    BATTECHNO_SKIP_DOTENV: '1',
    EPROJECTO_SKIP_DOTENV: '1',
    ALLOW_TEST_DB_WRITES: 'true',
    EPROJECTO_PHASE8B_RUN_ID: runId,
    EPROJECTO_PHASE8B_MARKER_FILE: markerPath,
    TEST_DATABASE_URL: `postgresql://phase8b_test:synth@127.0.0.1:${APPROVED_PORT}/${APPROVED_DB}`,
    DATABASE_URL: `postgresql://phase8b_test:synth@127.0.0.1:${APPROVED_PORT}/${APPROVED_DB}`,
    ...overrides,
  };
}

describe('Phase 8B negative controls', () => {
  it('1 rejects missing test mode', () => {
    assert.throws(() => assertPhase8bSafe(baseEnv({ EPROJECTO_PHASE8B_INTEGRATION: undefined })), /missing EPROJECTO_PHASE8B_INTEGRATION/);
  });

  it('2 rejects missing ownership marker', () => {
    assert.throws(
      () =>
        assertPhase8bSafe(
          baseEnv({ EPROJECTO_PHASE8B_MARKER_FILE: path.join(STATE, 'does-not-exist.json') })
        ),
      /missing ownership marker/
    );
  });

  it('3 rejects non-approved hostname before connect', () => {
    assert.throws(
      () =>
        assertPhase8bSafe(
          baseEnv({
            TEST_DATABASE_URL: `postgresql://phase8b_test:x@evil.example.com:${APPROVED_PORT}/${APPROVED_DB}`,
            DATABASE_URL: `postgresql://phase8b_test:x@evil.example.com:${APPROVED_PORT}/${APPROVED_DB}`,
          })
        ),
      /hostname not approved/
    );
  });

  it('4 rejects non-approved database name', () => {
    assert.throws(
      () =>
        assertPhase8bSafe(
          baseEnv({
            TEST_DATABASE_URL: `postgresql://phase8b_test:x@127.0.0.1:${APPROVED_PORT}/postgres`,
            DATABASE_URL: `postgresql://phase8b_test:x@127.0.0.1:${APPROVED_PORT}/postgres`,
          })
        ),
      /database name/
    );
  });

  it('5 rejects wrong port', () => {
    assert.throws(
      () =>
        assertPhase8bSafe(
          baseEnv({
            TEST_DATABASE_URL: `postgresql://phase8b_test:x@127.0.0.1:5432/${APPROVED_DB}`,
            DATABASE_URL: `postgresql://phase8b_test:x@127.0.0.1:5432/${APPROVED_DB}`,
          })
        ),
      /port must be/
    );
  });

  it('6 rejects production-shaped Neon URL before DNS', () => {
    assert.throws(
      () =>
        assertPhase8bSafe(
          baseEnv({
            TEST_DATABASE_URL: `postgresql://u:p@ep-fake.us-east-2.aws.neon.tech/${APPROVED_DB}`,
            DATABASE_URL: `postgresql://u:p@ep-fake.us-east-2.aws.neon.tech/${APPROVED_DB}`,
          })
        ),
      /hostname not approved|production-shaped/
    );
  });

  it('7 rejects missing dotenv skip', () => {
    assert.throws(
      () =>
        assertPhase8bSafe(
          baseEnv({ BATTECHNO_SKIP_DOTENV: undefined, EPROJECTO_SKIP_DOTENV: undefined })
        ),
      /dotenv skip/
    );
  });

  it('8 rejects ALLOW_NEON_TEST_DATABASE', () => {
    assert.throws(() => assertPhase8bSafe(baseEnv({ ALLOW_NEON_TEST_DATABASE: 'true' })), /ALLOW_NEON/);
  });

  it('accepts approved local configuration shape', () => {
    const result = assertPhase8bSafe(baseEnv());
    assert.equal(result.ok, true);
    assert.match(result.redacted, /127\.0\.0\.1:55432/);
  });
});
