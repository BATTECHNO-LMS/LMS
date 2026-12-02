'use strict';

const path = require('path');
const http = require('http');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');

loadPhase8bEnv();
process.env.PORT = '4022';
process.env.RESEND_API_KEY = '';

const BACKEND = path.resolve(__dirname, '../../../backend');
const { generateTotpCode } = require(path.join(BACKEND, 'src/modules/auth/mfa/totp.js'));
const { PrismaClient } = require(path.join(BACKEND, 'node_modules/@prisma/client'));

async function req(method, p, body, token) {
  const payload = body ? JSON.stringify(body) : null;
  return new Promise((resolve, reject) => {
    const r = http.request(
      {
        hostname: '127.0.0.1',
        port: 4022,
        path: '/api/v1' + p,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let d = '';
        res.on('data', (c) => {
          d += c;
        });
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(d || 'null');
          } catch (_) {
            json = { raw: d };
          }
          resolve({ status: res.statusCode, json });
        });
      }
    );
    r.on('error', reject);
    if (payload) r.write(payload);
    r.end();
  });
}

(async () => {
  const prisma = new PrismaClient();
  const u = await prisma.users.findUnique({ where: { email: 'admin.a@synth-uni-a.test' } });
  console.log('dbUser', {
    id: u.id,
    primary_university_id: u.primary_university_id,
    primary_organization_id: u.primary_organization_id,
  });
  await prisma.auth_mfa_challenges.deleteMany({ where: { user_id: u.id } }).catch(() => {});
  await prisma.user_mfa_recovery_codes.deleteMany({ where: { user_id: u.id } }).catch(() => {});
  await prisma.user_mfa_methods.deleteMany({ where: { user_id: u.id } }).catch(() => {});
  await prisma.$disconnect();

  const app = require(path.join(BACKEND, 'src/app.js'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(4022, '127.0.0.1', r));

  const login = await req('POST', '/auth/login', {
    email: 'admin.a@synth-uni-a.test',
    password: 'Phase8b!SyntheticPass1',
    portalType: 'UNIVERSITY',
  });
  console.log('login', login.status, login.json.code, Object.keys(login.json.data || {}));
  const ct = login.json.data.mfa.challengeToken;
  const start = await req('POST', '/auth/mfa/enroll/start', { challengeToken: ct });
  const secret = String(start.json.data.manualEntryKey).replace(/\s+/g, '');
  const code = await generateTotpCode(secret);
  await req('POST', '/auth/mfa/enroll/verify', { challengeToken: ct, code });
  const done = await req('POST', '/auth/mfa/enroll/complete', {
    challengeToken: ct,
    acknowledged: true,
  });
  console.log('complete keys', Object.keys(done.json.data || {}));
  const token = done.json.data.token || done.json.data.accessToken;
  const me = await req('GET', '/auth/me', null, token);
  const uinfo = me.json.data.user || me.json.data;
  console.log(
    JSON.stringify(
      {
        meStatus: me.status,
        organizationType: uinfo.organizationType,
        portalType: uinfo.portalType,
        universityId: uinfo.universityId,
        organizationId: uinfo.organizationId,
        roles: uinfo.roles,
        isGlobal: uinfo.isGlobal,
      },
      null,
      2
    )
  );
  const opp = await req('GET', '/admin/field-training/', null, token);
  console.log('list', opp.status, opp.json && opp.json.code, opp.json && opp.json.message);
  server.close();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
