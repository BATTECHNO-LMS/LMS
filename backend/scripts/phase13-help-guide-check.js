'use strict';

async function main() {
  const login = await fetch('http://127.0.0.1:4000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'spec.cs@local.test',
      password: 'SpecTasksLocal!234',
      portalType: 'UNIVERSITY',
    }),
  });
  const body = await login.json();
  const token = body?.data?.token;
  const paths = [
    '/api/v1/onboarding/active?guide_key=field_training_student',
    '/api/v1/onboarding/active',
    '/api/v1/student/onboarding/field-training',
  ];
  const results = [];
  for (const path of paths) {
    const res = await fetch(`http://127.0.0.1:4000${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    results.push({ path, status: res.status });
  }
  console.log(JSON.stringify({ login: login.status, results }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
