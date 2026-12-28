'use strict';

const PASSWORD = 'SpecTasksLocal!234';

async function login(email) {
  const started = Date.now();
  const res = await fetch('http://127.0.0.1:4000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, portalType: 'UNIVERSITY' }),
  });
  const body = await res.json();
  return { token: body?.data?.token, ms: Date.now() - started, status: res.status };
}

async function timed(path, token) {
  const started = Date.now();
  const res = await fetch(`http://127.0.0.1:4000${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const buf = await res.arrayBuffer();
  return { path, status: res.status, ms: Date.now() - started, bytes: buf.byteLength };
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

(async () => {
  const student = await login('spec.cs@local.test');
  const admin = await login('spec.admin@local.test');
  const samples = { student_tasks: [], analytics: [], team_workspace: [] };
  for (let i = 0; i < 8; i += 1) {
    samples.student_tasks.push(await timed(
      '/api/v1/student/field-training/fb3849d0-69a8-4d27-9cf6-739552ffec7b/tasks',
      student.token
    ));
    samples.analytics.push(await timed('/api/v1/admin/field-training/task-analytics?page=1&page_size=25', admin.token));
    samples.team_workspace.push(await timed(
      '/api/v1/student/field-training/team-projects/98c7a4b6-b564-4b1e-8145-cb997bffbac0/workspace',
      student.token
    ));
  }
  const summarize = (rows) => ({
    n: rows.length,
    statuses: [...new Set(rows.map((row) => row.status))],
    p50_ms: percentile(rows.map((row) => row.ms), 50),
    p95_ms: percentile(rows.map((row) => row.ms), 95),
    max_bytes: Math.max(...rows.map((row) => row.bytes)),
  });
  console.log(JSON.stringify({
    conditions: {
      host: '127.0.0.1',
      database: 'lms_v1_spec_tasks',
      samples_per_endpoint: 8,
      note: 'Synthetic local cohort only; not a concurrent-user capacity claim.',
    },
    student_login_ms: student.ms,
    admin_login_ms: admin.ms,
    student_tasks: summarize(samples.student_tasks),
    analytics: summarize(samples.analytics),
    team_workspace: summarize(samples.team_workspace),
  }, null, 2));
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
