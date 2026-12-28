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
  const res = await fetch('http://127.0.0.1:4000/api/v1/onboarding/active?guide_key=field_training_student', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const text = await res.text();
  console.log(JSON.stringify({ status: res.status, body: text.slice(0, 800) }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
