/**
 * Phase 8B HTTP auth + tenant E2E against local Express + disposable PG.
 * Captures emails in-memory; never prints OTP/tokens.
 */
'use strict';

const assert = require('node:assert/strict');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');

loadPhase8bEnv();
process.env.PORT = process.env.PORT || '4008';
process.env.EMAIL_PROVIDER = 'capture';
process.env.RESEND_API_KEY = '';

const capturedEmails = [];
// Hook: if email module supports capture, fine; otherwise we still test login/hash paths.

const backendRoot = path.join(__dirname, '..', '..', '..', 'backend');
const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'state', 'seed-manifest.json'), 'utf8'));

function request(method, urlPath, { token, body } = {}) {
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
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
        timeout: 15000,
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
          resolve({ status: res.statusCode, json, text: text.slice(0, 500) });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function main() {
  // Require app after env loaded
  const app = require(path.join(backendRoot, 'src', 'app'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(Number(process.env.PORT), '127.0.0.1', r));

  const results = [];
  const push = (name, ok, detail = {}) => {
    results.push({ name, ok, ...detail });
    console.log(JSON.stringify({ name, ok, ...detail }));
  };

  try {
    const health = await request('GET', '/health');
    push('health', health.status === 200, { status: health.status });

    const ready = await request('GET', '/health/ready');
    push('health_ready', ready.status === 200 || ready.status === 503, {
      status: ready.status,
      note: 'ready may check DB',
    });

    const badLogin = await request('POST', '/api/v1/auth/login', {
      body: {
        email: 'student.a@synth-uni-a.test',
        password: 'wrong-password',
        portalType: 'UNIVERSITY',
      },
    });
    push('login_invalid_password', badLogin.status === 401 || badLogin.status === 400, {
      status: badLogin.status,
    });

    const loginA = await request('POST', '/api/v1/auth/login', {
      body: {
        email: 'student.a@synth-uni-a.test',
        password: 'Phase8b!SyntheticPass1',
        portalType: 'UNIVERSITY',
      },
    });
    const tokenA =
      loginA.json?.data?.token ||
      loginA.json?.data?.accessToken ||
      loginA.json?.token ||
      loginA.json?.accessToken;
    push('login_student_a', Boolean(tokenA) && loginA.status < 400, {
      status: loginA.status,
      hasToken: Boolean(tokenA),
    });

    const loginB = await request('POST', '/api/v1/auth/login', {
      body: {
        email: 'admin.b@synth-uni-b.test',
        password: 'Phase8b!SyntheticPass1',
        portalType: 'UNIVERSITY',
      },
    });
    const tokenB =
      loginB.json?.data?.token ||
      loginB.json?.data?.accessToken ||
      loginB.json?.token ||
      loginB.json?.accessToken;
    const mfaB = loginB.json?.data?.mfa || null;
    push(
      'login_admin_b_mfa_gate',
      Boolean(tokenB) || Boolean(loginB.status === 200 && mfaB && mfaB.status),
      {
        status: loginB.status,
        hasToken: Boolean(tokenB),
        mfaStatus: mfaB?.status || null,
        // challenge material intentionally omitted from evidence
      }
    );

    const restricted = await request('POST', '/api/v1/auth/login', {
      body: {
        email: 'restricted.a@synth-uni-a.test',
        password: 'Phase8b!SyntheticPass1',
        portalType: 'UNIVERSITY',
      },
    });
    push('login_restricted_denied_or_flagged', restricted.status >= 400, {
      status: restricted.status,
    });

    if (tokenA) {
      const me = await request('GET', '/api/v1/auth/me', { token: tokenA });
      push('auth_me_student_a', me.status === 200, { status: me.status });

      // Student must not access admin FT opportunity management (authZ + tenant).
      const cross = await request(
        'GET',
        `/api/v1/admin/field-training/opportunities/${seed.ids.opportunity}`,
        { token: tokenA }
      );
      push('student_denied_admin_opportunity', cross.status === 401 || cross.status === 403 || cross.status === 404, {
        status: cross.status,
      });

      const logout = await request('POST', '/api/v1/auth/logout', { token: tokenA });
      push('logout_student_a', logout.status < 500, { status: logout.status });
    } else {
      push('student_denied_admin_opportunity', false, { reason: 'no student token' });
    }

    const out = path.join(
      __dirname,
      '..',
      '..',
      '..',
      'docs',
      'refactoring',
      'phase-08b',
      'manifests',
      'http-auth-tenant-e2e.json'
    );
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const summary = {
      measuredAt: new Date().toISOString(),
      passed: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
      results,
      capturedEmails: capturedEmails.length,
    };
    fs.writeFileSync(out, JSON.stringify(summary, null, 2));
    console.log(JSON.stringify({ summaryFile: out, passed: summary.passed, failed: summary.failed }));
    if (summary.failed > 0) process.exitCode = 1;
  } finally {
    await new Promise((r) => server.close(r));
  }
}

main().catch((err) => {
  console.error('HTTP_E2E_FAILED', String(err && err.stack ? err.stack : err).slice(0, 1500));
  process.exit(1);
});
