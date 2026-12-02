'use strict';
const path = require('path');
const fs = require('fs');
const root = path.resolve(__dirname, '../../../..');
const { loadPhase8bEnv } = require(path.join(root, 'qa/phase-08b/scripts/load-phase8b-env.cjs'));
loadPhase8bEnv();

const BASE = process.env.PUBLIC_BASE_URL || 'http://127.0.0.1:4008';
const results = [];
const note = (id, ok, detail) => results.push({ id, ok: !!ok, detail });

async function req(method, p, { token, body } = {}) {
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function main() {
  const health = await req('GET', '/health');
  note('health', health.status === 200, { status: health.status });

  const login = await req('POST', '/api/v1/auth/login', {
    body: {
      email: 'student.a@synth-uni-a.test',
      password: 'Phase8b!SyntheticPass1',
      portalType: 'UNIVERSITY',
    },
  });
  const token =
    login.data?.data?.token ||
    login.data?.data?.accessToken ||
    login.data?.accessToken ||
    login.data?.token ||
    null;
  note('student_login', login.status < 400 && Boolean(token), {
    status: login.status,
    keys: login.data ? Object.keys(login.data).slice(0, 12) : [],
    dataKeys: login.data?.data ? Object.keys(login.data.data).slice(0, 12) : [],
  });

  if (token) {
    const me = await req('GET', '/api/v1/auth/me', { token });
    note('session_me', me.status < 400, { status: me.status });
    const dash = await req('GET', '/api/v1/student/dashboard-summary', { token });
    note('student_dashboard_summary', dash.status < 500, { status: dash.status });
    const ft = await req('GET', '/api/v1/student/field-training/opportunities', { token });
    note('ft_opportunities', ft.status < 500, { status: ft.status });
    const apps = await req('GET', '/api/v1/student/field-training/applications', { token });
    note('ft_applications', apps.status < 500, { status: apps.status });
    const notif = await req('GET', '/api/v1/notifications/unread-count', { token });
    note('notifications_unread', notif.status < 500, { status: notif.status });
    const ann = await req('GET', '/api/v1/announcements/active', { token });
    note('announcements_active', ann.status < 500, {
      status: ann.status,
      prismaCode: ann.data?.prismaCode || ann.data?.code || null,
    });
    const pops = await req('GET', '/api/v1/popups/active', { token });
    note('popups_active', pops.status < 500, {
      status: pops.status,
      prismaCode: pops.data?.prismaCode || pops.data?.code || null,
    });
  }

  const out = {
    measuredAt: new Date().toISOString(),
    base: BASE,
    pass: results.filter((r) => r.ok).length,
    fail: results.filter((r) => !r.ok).length,
    results,
  };
  fs.writeFileSync(
    path.join(__dirname, '..', 'manifests', 'mobile-api-smoke.json'),
    JSON.stringify(out, null, 2)
  );
  console.log(JSON.stringify(out));
  process.exit(out.fail ? 1 : 0);
}

main().catch((e) => {
  console.error('ERR', String(e && e.message ? e.message : e).slice(0, 400));
  process.exit(1);
});
