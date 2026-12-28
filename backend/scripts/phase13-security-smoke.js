'use strict';

const PASSWORD = 'SpecTasksLocal!234';

async function login(email, portalType = 'UNIVERSITY') {
  const res = await fetch('http://127.0.0.1:4000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, portalType }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, token: body?.data?.token || null };
}

async function call(path, token, options = {}) {
  const res = await fetch(`http://127.0.0.1:4000${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  return { status: res.status, body: text.slice(0, 300) };
}

(async () => {
  const cs = await login('spec.cs@local.test');
  const other = await login('spec.other.student@local.test');
  const instructor = await login('spec.instructor@local.test');
  const reviewer = await login('spec.reviewer@local.test');
  const admin = await login('spec.admin@local.test');
  const otherAdmin = await login('spec.other.admin@local.test');
  const unauth = await call('/api/v1/student/field-training/career-portfolio');
  const csPortfolio = await call('/api/v1/student/field-training/career-portfolio', cs.token);
  const otherPortfolio = await call('/api/v1/student/field-training/career-portfolio', other.token);
  const studentAdminAnalytics = await call('/api/v1/admin/field-training/task-analytics', cs.token);
  const reviewerMutate = await call('/api/v1/academic/field-training/task-analytics/warnings/evaluate', reviewer.token, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  const otherAdminOpp = await call(
    '/api/v1/admin/field-training/fb3849d0-69a8-4d27-9cf6-739552ffec7b/tasks',
    otherAdmin.token
  );
  const csTasks = await call(
    '/api/v1/student/field-training/fb3849d0-69a8-4d27-9cf6-739552ffec7b/tasks',
    cs.token
  );
  const leaked = /model_answer|hidden_test|reference_solution|private_test/i.test(csTasks.body);
  console.log(JSON.stringify({
    logins: {
      cs: cs.status,
      other: other.status,
      instructor: instructor.status,
      reviewer: reviewer.status,
      admin: admin.status,
      otherAdmin: otherAdmin.status,
    },
    unauth_portfolio: unauth.status,
    cs_portfolio: csPortfolio.status,
    other_portfolio: otherPortfolio.status,
    student_admin_analytics: studentAdminAnalytics.status,
    reviewer_evaluate: reviewerMutate.status,
    other_admin_tasks: otherAdminOpp.status,
    cs_tasks: csTasks.status,
    cs_tasks_confidential_leak: leaked,
  }, null, 2));
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
