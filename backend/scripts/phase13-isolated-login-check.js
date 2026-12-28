'use strict';

async function main() {
  const health = await fetch('http://127.0.0.1:4000/health');
  const healthBody = await health.json().catch(() => ({}));
  const login = await fetch('http://127.0.0.1:4000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'spec.cs@local.test',
      password: 'SpecTasksLocal!234',
      portalType: 'UNIVERSITY',
    }),
  });
  const loginBody = await login.json().catch(() => ({}));
  const token = loginBody?.data?.token || loginBody?.token;
  let me = null;
  if (token) {
    const meRes = await fetch('http://127.0.0.1:4000/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    me = { status: meRes.status, email: (await meRes.json().catch(() => ({})))?.data?.email || null };
  }
  const dbHint = JSON.stringify(healthBody).toLowerCase();
  console.log(JSON.stringify({
    health_status: health.status,
    health_has_neon: dbHint.includes('neon'),
    login_status: login.status,
    login_ok: Boolean(token),
    me,
  }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
