/**
 * Phase 8B MFA enrollment E2E for admin B. Never prints secrets/OTP/tokens/recovery codes.
 */
'use strict';

const assert = require('node:assert/strict');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');

loadPhase8bEnv();
process.env.PORT = process.env.PORT || '4012';

const backendRoot = path.join(__dirname, '..', '..', '..', 'backend');
const { generateTotpCode } = (() => {
  // Prefer backend totp helper if exported; else use otplib authenticator
  try {
    const totp = require(path.join(backendRoot, 'src', 'modules', 'auth', 'mfa', 'totp.js'));
    return {
      generateTotpCode: async (secret) => {
        if (typeof totp.generateTotpCode === 'function') return totp.generateTotpCode(secret);
        const { authenticator } = require(path.join(backendRoot, 'node_modules', 'otplib'));
        return authenticator.generate(secret);
      },
    };
  } catch {
    const { authenticator } = require(path.join(backendRoot, 'node_modules', 'otplib'));
    return { generateTotpCode: async (secret) => authenticator.generate(secret) };
  }
})();

function request(method, urlPath, { body, headers } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: Number(process.env.PORT),
        path: urlPath,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(headers || {}),
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
        timeout: 20000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode, json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function extractSecret(enrollStartJson) {
  const data = enrollStartJson?.data || enrollStartJson;
  return data?.manualEntryKey || data?.secret || data?.totpSecret || null;
}

async function main() {
  const app = require(path.join(backendRoot, 'src', 'app'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(Number(process.env.PORT), '127.0.0.1', r));
  const evidence = { steps: [] };
  const note = (name, ok, extra = {}) => {
    evidence.steps.push({ name, ok, ...extra });
  };

  try {
    const login = await request('POST', '/api/v1/auth/login', {
      body: {
        email: 'admin.b@synth-uni-b.test',
        password: 'Phase8b!SyntheticPass1',
        portalType: 'UNIVERSITY',
      },
    });
    const challengeToken = login.json?.data?.mfa?.challengeToken;
    note('login_returns_enroll_challenge', Boolean(challengeToken) && login.status === 200, {
      status: login.status,
      mfaStatus: login.json?.data?.mfa?.status || null,
    });
    assert.ok(challengeToken, 'expected enroll challenge');

    const start = await request('POST', '/api/v1/auth/mfa/enroll/start', {
      body: { challengeToken },
    });
    const secret = extractSecret(start.json);
    note('enroll_start', Boolean(secret) && start.status < 400, { status: start.status });
    assert.ok(secret, 'expected TOTP secret once');

    const code = await generateTotpCode(String(secret).replace(/\s+/g, ''));
    const verify = await request('POST', '/api/v1/auth/mfa/enroll/verify', {
      body: { challengeToken, code },
    });
    note('enroll_verify', verify.status < 400 && verify.json?.success !== false, {
      status: verify.status,
      hasRecoveryCodes: Array.isArray(verify.json?.data?.recoveryCodes),
    });

    const complete = await request('POST', '/api/v1/auth/mfa/enroll/complete', {
      body: { challengeToken, acknowledged: true },
    });
    const sessionToken =
      complete.json?.data?.token ||
      complete.json?.data?.accessToken ||
      complete.json?.token;
    note('enroll_complete_issues_session', Boolean(sessionToken) && complete.status < 400, {
      status: complete.status,
      hasSession: Boolean(sessionToken),
    });

    if (sessionToken) {
      const me = await request('GET', '/api/v1/auth/me', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      note('mfa_session_me', me.status === 200, { status: me.status });

      // Cross-tenant: Uni B admin must not read Uni A opportunity
      const seed = JSON.parse(
        fs.readFileSync(path.join(__dirname, '..', 'state', 'seed-manifest.json'), 'utf8')
      );
      const cross = await request('GET', `/api/v1/admin/field-training/opportunities/${seed.ids.opportunity}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      note('admin_b_denied_uni_a_opportunity', cross.status === 403 || cross.status === 404, {
        status: cross.status,
      });
    }

    const passed = evidence.steps.filter((s) => s.ok).length;
    const failed = evidence.steps.filter((s) => !s.ok).length;
    const out = path.join(
      __dirname,
      '..',
      '..',
      '..',
      'docs',
      'refactoring',
      'phase-08b',
      'manifests',
      'http-mfa-enroll-e2e.json'
    );
    fs.writeFileSync(out, JSON.stringify({ measuredAt: new Date().toISOString(), passed, failed, steps: evidence.steps }, null, 2));
    console.log(JSON.stringify({ passed, failed, out }));
    if (failed) process.exitCode = 1;
  } finally {
    await new Promise((r) => server.close(r));
  }
}

main().catch((err) => {
  console.error('MFA_E2E_FAILED', String(err && err.message ? err.message : err).slice(0, 400));
  process.exit(1);
});
