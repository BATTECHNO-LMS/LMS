/**
 * Reviewer API probe against the isolated Phase 8B API (127.0.0.1:4008 only).
 * Usage: node probe-reviewer-api.cjs [label]
 * Writes sanitized evidence (counts / status codes, no tokens) to state/probe-<label>.json
 */
'use strict';

const fs = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:4008/api/v1';
const PASSWORD = 'Phase8b!SyntheticPass1';
const label = process.argv[2] || 'run';
const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'state', 'reviewer-seed-manifest.json'), 'utf8'));
const { O1, O2 } = seed.opportunities;
const A = seed.applications;

async function login(email) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const body = await res.json().catch(() => ({}));
  const token = body?.data?.token || body?.token || body?.data?.accessToken;
  return { status: res.status, token, code: body?.code || body?.error?.code };
}

async function call(token, method, url, body) {
  const res = await fetch(`${BASE}${url}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get('content-type') || '';
  let json = null;
  if (type.includes('json')) json = await res.json().catch(() => null);
  else await res.arrayBuffer();
  return { status: res.status, type: type.split(';')[0], json };
}

function names(list) {
  return (list || []).map((r) => r.student_name || r.full_name || r.student?.full_name || r.name || '?');
}

async function probeReviewer(email) {
  const out = { email };
  const l = await login(email);
  out.login = l.status;
  if (!l.token) return { ...out, loginCode: l.code };
  const t = l.token;
  const dash = await call(t, 'GET', '/academic/field-training/dashboard');
  out.dashboard = {
    status: dash.status,
    summary: dash.json?.data?.summary,
    recent: names(dash.json?.data?.recent_applications),
  };
  const students = await call(t, 'GET', '/academic/field-training/students?limit=100');
  const sd = students.json?.data;
  out.students = {
    status: students.status,
    rows: names(sd?.students),
    summary_total: sd?.summary?.total_applicants,
    participating_students: sd?.university?.participating_students,
  };
  const uni = await call(t, 'GET', '/academic/field-training/reports/university');
  const ud = uni.json?.data;
  out.universityReport = {
    status: uni.status,
    total: ud?.summary?.total_applicants,
    students: names(ud?.students),
  };
  const opps = await call(t, 'GET', '/academic/field-training/opportunities');
  out.opportunities = {
    status: opps.status,
    items: (opps.json?.data?.opportunities || []).map((o) => ({
      title: o.title,
      applicants: o.total_applicants ?? o.applicants_count ?? o.applications_count ?? null,
    })),
  };
  for (const [key, id] of [['O1', O1], ['O2', O2]]) {
    const d = await call(t, 'GET', `/academic/field-training/opportunities/${id}`);
    out[`opportunity_${key}`] = { status: d.status, students: names(d.json?.data?.students || d.json?.data?.applications) };
  }
  out.studentReports = {};
  for (const [key, id] of Object.entries(A)) {
    const r = await call(t, 'GET', `/academic/field-training/reports/students/${id}`);
    out.studentReports[key] = r.status;
  }
  const evals = await call(t, 'GET', '/academic/field-training/evaluation-reports');
  out.evaluationReports = { status: evals.status, count: (evals.json?.data?.items || evals.json?.data || []).length };
  for (const [key, id] of [['O1', O1], ['O2', O2]]) {
    const g = await call(t, 'GET', `/academic/field-training/evaluation-reports/supervisor-groups?opportunity_id=${id}`);
    const groups = g.json?.data?.groups || g.json?.data || [];
    out[`supervisorGroups_${key}`] = {
      status: g.status,
      groups: Array.isArray(groups)
        ? groups.map((x) => ({ supervisor: x.supervisor_label, students: names(x.students) }))
        : groups,
    };
  }
  const zip = await call(t, 'POST', '/academic/field-training/evaluation-reports/zip', { application_ids: Object.values(A) });
  out.zipExplicitIds = { status: zip.status, type: zip.type, code: zip.json?.code };
  const roster = await call(t, 'GET', `/academic/field-training/opportunities/${O1}/recorded-lectures`);
  out.recordedLectures = { status: roster.status };
  const certs = await call(t, 'GET', '/certificates');
  const cd = certs.json?.data;
  out.certificates = {
    status: certs.status,
    count: Array.isArray(cd) ? cd.length : (cd?.items || cd?.rows || []).length,
    total: certs.json?.meta?.total ?? cd?.total ?? null,
    code: certs.json?.code,
  };
  const enr = await call(t, 'GET', '/enrollments/pending');
  out.enrollmentsPending = { status: enr.status };
  const rep = await call(t, 'GET', '/reports/universities');
  out.reportsUniversities = { status: rep.status, rows: (rep.json?.data || []).length };
  const gen = await call(t, 'POST', '/academic/field-training/reports/university/generate');
  out.generateUniversity = gen.status;
  const users = await call(t, 'GET', '/users?limit=5');
  out.usersList = { status: users.status, count: (users.json?.data?.items || users.json?.data || []).length };
  const activity = await call(t, 'POST', '/auth/session/activity', {});
  const nav = await call(t, 'POST', '/activity/navigation', { module: 'REPORT', report_key: 'reviewer_dashboard' });
  const blockedWrite = await call(t, 'POST', `/admin/field-training/opportunities/${O1}/publish`, {});
  out.selfServiceWrites = {
    sessionActivity: activity.status,
    navigation: nav.status,
    businessWriteBlocked: { status: blockedWrite.status, code: blockedWrite.json?.code },
  };
  const evalsMissing = await call(t, 'GET', '/academic/field-training/evaluation-reports?generated=no');
  const evalRows = [...(evals.json?.data?.reports || []), ...(evalsMissing.json?.data?.reports || [])];
  out.evaluationSupervisorNames = evalRows.map((r) => ({ student: r.studentName, supervisor: r.academicSupervisorName || null }));
  return out;
}

(async () => {
  const results = [];
  for (const email of ['reviewer.a@synth-uni-a.test', 'reviewer.a2@synth-uni-a.test', 'reviewer.b@synth-uni-b.test', 'reviewer.nouni@phase8b.test']) {
    try {
      results.push(await probeReviewer(email));
    } catch (e) {
      results.push({ email, error: String(e.message).slice(0, 200) });
    }
  }
  const file = path.join(__dirname, 'state', `probe-${label}.json`);
  fs.writeFileSync(file, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 1));
})();
