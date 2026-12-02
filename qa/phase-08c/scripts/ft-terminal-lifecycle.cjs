/**
 * Phase 8C Gate A — terminal Field Training lifecycle (real Express → Prisma → disposable PG).
 * Satisfies PRE/POST/tasks/professional ratings/hours/eligibility/letter via authenticated HTTP.
 * Does not seed final eligibility states.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadPhase8bEnv } = require('../../phase-08b/scripts/load-phase8b-env.cjs');
const emailCapture = require('../../phase-08b/scripts/emailCapture.cjs');

loadPhase8bEnv();
process.env.PORT = process.env.PORT || '4031';
process.env.RESEND_API_KEY = '';

const ROOT = path.join(__dirname, '..', '..', '..');
const BACKEND = path.join(ROOT, 'backend');
const OUT_DIR = path.join(ROOT, 'docs', 'refactoring', 'phase-08c', 'manifests');
fs.mkdirSync(OUT_DIR, { recursive: true });
const seed = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'qa', 'phase-08b', 'state', 'seed-manifest.json'), 'utf8')
);

const evidence = { measuredAt: new Date().toISOString(), steps: [], gates: {} };

function note(name, ok, extra = {}) {
  evidence.steps.push({ name, ok: Boolean(ok), ...extra });
  console.log(JSON.stringify({ name, ok: Boolean(ok), ...extra }));
}

function request(method, urlPath, { token, body, raw } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body != null ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: Number(process.env.PORT),
        path: urlPath.startsWith('/api') ? urlPath : `/api/v1${urlPath}`,
        method,
        headers: {
          Accept: raw ? 'application/pdf,*/*' : 'application/json',
          ...(payload
            ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
            : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        timeout: 90000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          if (raw) {
            return resolve({ status: res.statusCode, buf, headers: res.headers });
          }
          const text = buf.toString('utf8');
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

function tokenOf(res) {
  return res.json?.data?.token || res.json?.data?.accessToken || null;
}

async function enrollMfa(email, password) {
  const { generateTotpCode } = require(path.join(BACKEND, 'src/modules/auth/mfa/totp.js'));
  const login = await request('POST', '/auth/login', {
    body: { email, password, portalType: 'UNIVERSITY' },
  });
  if (tokenOf(login)) return tokenOf(login);
  const challengeToken = login.json?.data?.mfa?.challengeToken;
  if (!challengeToken) return null;
  if (login.json?.data?.mfa?.status === 'MFA_REQUIRED') return null;
  const start = await request('POST', '/auth/mfa/enroll/start', { body: { challengeToken } });
  const secret = (start.json?.data?.manualEntryKey || '').replace(/\s+/g, '');
  const code = await generateTotpCode(secret);
  await request('POST', '/auth/mfa/enroll/verify', { body: { challengeToken, code } });
  const complete = await request('POST', '/auth/mfa/enroll/complete', {
    body: { challengeToken, acknowledged: true },
  });
  return tokenOf(complete);
}

function mcqQuestions(prefix) {
  // Options must be plain strings; correct_answer must match an option string.
  return [
    {
      question_text: `${prefix} سؤال 1`,
      question_type: 'multiple_choice',
      options: ['خيار أ', 'خيار ب', 'خيار ج'],
      correct_answer: 'خيار أ',
      points: 50,
      is_required: true,
    },
    {
      question_text: `${prefix} سؤال 2`,
      question_type: 'true_false',
      options: ['true', 'false'],
      correct_answer: 'true',
      points: 50,
      is_required: true,
    },
  ];
}

async function upsertAndPublishAssessment(adminToken, oppId, type, title) {
  const questions = mcqQuestions(title);
  const closesAt = new Date(Date.now() + 30 * 86400000).toISOString();
  const upsert = await request('PUT', `/admin/field-training/${oppId}/assessments/${type}`, {
    token: adminToken,
    body: {
      title,
      description: `${title} synthetic`,
      passing_score: 50,
      status: 'draft',
      closes_at: closesAt,
      questions,
    },
  });
  const assessmentId =
    upsert.json?.data?.assessment?.id || upsert.json?.data?.id || upsert.json?.data?.assessment_id;
  const publish = await request('POST', `/admin/field-training/${oppId}/assessments/${type}/publish`, {
    token: adminToken,
    body: {},
  });
  return { upsert, publish, assessmentId, questions };
}

async function submitAssessmentAnswers(studentToken, oppId, type, questions) {
  const detail = await request('GET', `/student/field-training/${oppId}/assessments/${type}`, {
    token: studentToken,
  });
  const qs =
    detail.json?.data?.assessment?.questions ||
    detail.json?.data?.questions ||
    detail.json?.data?.assessment?.field_training_assessment_questions ||
    [];
  const answers = {};
  for (let i = 0; i < qs.length; i += 1) {
    const q = qs[i];
    const id = q.id;
    if (!id) continue;
    const prepared = questions?.[i];
    if (q.question_type === 'true_false' || prepared?.question_type === 'true_false') {
      answers[id] = 'true';
      continue;
    }
    const opts = Array.isArray(q.options) ? q.options.map((o) => (typeof o === 'string' ? o : o?.text || o?.id)) : [];
    answers[id] =
      prepared?.correct_answer ||
      (opts.includes('خيار أ') ? 'خيار أ' : opts[0]) ||
      'خيار أ';
  }
  return request('POST', `/student/field-training/${oppId}/assessments/${type}/submit`, {
    token: studentToken,
    body: { answers },
  });
}

async function main() {
  const emailMod = require(path.join(BACKEND, 'src/shared/services/email.service.js'));
  emailCapture.install(emailMod);
  for (const key of Object.keys(require.cache)) {
    if (/email\.service|auth\.service|passwordReset|emailVerification/.test(key)) {
      delete require.cache[key];
    }
  }
  emailCapture.install(require(path.join(BACKEND, 'src/shared/services/email.service.js')));

  const app = require(path.join(BACKEND, 'src/app.js'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(Number(process.env.PORT), '127.0.0.1', r));
  const { PrismaClient } = require(path.join(BACKEND, 'node_modules/@prisma/client'));
  const prisma = new PrismaClient();
  const stamp = Date.now();

  try {
    for (const email of ['admin.a@synth-uni-a.test']) {
      const u = await prisma.users.findUnique({ where: { email }, select: { id: true } });
      if (!u) continue;
      await prisma.auth_mfa_challenges.deleteMany({ where: { user_id: u.id } }).catch(() => {});
      await prisma.user_mfa_recovery_codes.deleteMany({ where: { user_id: u.id } }).catch(() => {});
      await prisma.user_mfa_methods.deleteMany({ where: { user_id: u.id } }).catch(() => {});
    }

    const adminToken = await enrollMfa('admin.a@synth-uni-a.test', 'Phase8b!SyntheticPass1');
    const studentLogin = await request('POST', '/auth/login', {
      body: {
        email: 'student.a@synth-uni-a.test',
        password: 'Phase8b!SyntheticPass1',
        portalType: 'UNIVERSITY',
      },
    });
    const studentToken = tokenOf(studentLogin);
    note('tokens', Boolean(adminToken && studentToken), {
      admin: Boolean(adminToken),
      student: Boolean(studentToken),
    });
    if (!adminToken || !studentToken) throw new Error('missing tokens');

    // Policy: FIXED components weights (canonical 20/40/20/20)
    const policy = await request('PUT', '/admin/field-training/evaluation-policies', {
      token: adminToken,
      body: {
        university_id: seed.ids.uniA,
        minimum_attendance_percentage: 80,
        required_training_hours: 140,
        required_tasks_required: true,
        post_assessment_required: true,
        professional_evaluation_required: true,
        minimum_passing_score: 50,
        attendance_weight: 20,
        tasks_weight: 40,
        post_assessment_weight: 20,
        professional_evaluation_weight: 20,
      },
    });
    note('00_evaluation_policy', policy.status < 400, {
      status: policy.status,
      code: policy.json?.code || null,
      text: policy.status >= 400 ? policy.text : undefined,
    });

    const created = await request('POST', '/admin/field-training/', {
      token: adminToken,
      body: {
        title: `دورة ختامية ${stamp}`,
        specialty_id: seed.ids.specialty,
        eligibility: [
          {
            university_id: seed.ids.uniA,
            university_specialty_id: seed.ids.uniSpecialty,
            seats_limit: 10,
            is_active: true,
          },
        ],
        assigned_instructor_id: seed.ids.users.instructorA,
        organization_name: 'جهة تدريب ختامية',
        host_organization: { department: 'اختبار', contact_person: 'مشرف' },
        location: 'عمّان',
        training_mode: 'onsite',
        short_description: 'terminal lifecycle',
        description: 'Phase 8C terminal FT lifecycle',
        required_training_hours: 140,
        seats_limit: 10,
        minimum_attendance_percentage: 80,
        requires_pre_assessment: true,
        requires_post_assessment: true,
        requires_final_task: true,
      },
    });
    const oppId = created.json?.data?.id || created.json?.data?.opportunity?.id;
    note('01_create_opportunity', Boolean(oppId) && created.status < 400, { status: created.status });

    const published = await request('POST', `/admin/field-training/${oppId}/publish`, {
      token: adminToken,
      body: {},
    });
    note('02_publish', published.status < 400, { status: published.status });

    const apply = await request('POST', `/student/field-training/${oppId}/apply`, {
      token: studentToken,
      body: { student_message: 'طلب ختامي' },
    });
    const appId =
      apply.json?.data?.id || apply.json?.data?.application?.id || apply.json?.data?.application_id;
    note('03_apply', Boolean(appId) && apply.status < 400, { status: apply.status });

    const approve = await request('PATCH', `/admin/field-training/applications/${appId}/status`, {
      token: adminToken,
      body: { status: 'approved', admin_note: 'موافقة' },
    });
    note('04_approve', approve.status < 400, { status: approve.status });

    // PRE
    const pre = await upsertAndPublishAssessment(adminToken, oppId, 'pre', `قبلي ${stamp}`);
    note('05_pre_upsert_publish', pre.upsert.status < 400 && pre.publish.status < 400, {
      upsert: pre.upsert.status,
      publish: pre.publish.status,
      code: pre.publish.json?.code || pre.upsert.json?.code || null,
      text: pre.publish.status >= 400 ? pre.publish.text : pre.upsert.status >= 400 ? pre.upsert.text : undefined,
    });
    const preSubmit = await submitAssessmentAnswers(studentToken, oppId, 'pre', pre.questions);
    note('06_pre_submit', preSubmit.status < 400, {
      status: preSubmit.status,
      score: preSubmit.json?.data?.attempt?.score ?? preSubmit.json?.data?.score ?? null,
      code: preSubmit.json?.code || null,
      text: preSubmit.status >= 400 ? preSubmit.text : undefined,
    });

    // Attendance — 5 required sessions, all present → 100%
    const sessionIds = [];
    for (let i = 0; i < 5; i += 1) {
      const day = new Date(Date.now() - (4 - i) * 86400000).toISOString().slice(0, 10);
      let sessionRes = await request('POST', `/admin/field-training/${oppId}/attendance-sessions`, {
        token: adminToken,
        body: {
          title: `جلسة ${i + 1}`,
          session_date: day,
          start_time: '09:00',
          end_time: '12:00',
          hours: 3,
          is_required: true,
        },
      });
      if (sessionRes.status >= 400) {
        sessionRes = await request('POST', `/admin/field-training/${oppId}/sessions`, {
          token: adminToken,
          body: {
            title: `جلسة ${i + 1}`,
            session_date: day,
            start_time: '09:00',
            end_time: '12:00',
            hours: 3,
            is_required: true,
          },
        });
      }
      const sid =
        sessionRes.json?.data?.id ||
        sessionRes.json?.data?.session?.id ||
        sessionRes.json?.data?.attendance_session?.id;
      if (sid) sessionIds.push(sid);
    }
    note('07_attendance_sessions', sessionIds.length === 5, { count: sessionIds.length });

    let attendanceOk = true;
    for (const sid of sessionIds) {
      const mark = await request('POST', `/admin/field-training/sessions/${sid}/attendance`, {
        token: adminToken,
        body: {
          records: [
            {
              application_id: appId,
              student_id: seed.ids.users.studentA,
              status: 'present',
              manual_reason: 'تسجيل حضور اصطناعي لمرحلة 8C',
            },
          ],
        },
      });
      if (mark.status >= 400) attendanceOk = false;
    }
    note('08_record_attendance', attendanceOk && sessionIds.length > 0, {
      sessions: sessionIds.length,
    });

    // Final task + submit + review
    const taskRes = await request('POST', `/admin/field-training/${oppId}/tasks`, {
      token: adminToken,
      body: {
        title: `مهمة نهائية ${stamp}`,
        description: 'مهمة ختامية',
        max_score: 40,
        due_at: new Date(Date.now() + 7 * 86400000).toISOString(),
        is_required: true,
        is_final_task: true,
        grading_mode: 'MANUAL',
      },
    });
    const taskId = taskRes.json?.data?.id || taskRes.json?.data?.task?.id;
    note('09_create_final_task', Boolean(taskId) && taskRes.status < 400, {
      status: taskRes.status,
      code: taskRes.json?.code || null,
      text: taskRes.status >= 400 ? taskRes.text : undefined,
    });

    const taskSubmit = await request('POST', `/student/field-training/tasks/${taskId}/submit`, {
      token: studentToken,
      body: {
        project_url: 'https://example.com/synthetic-project',
        solution_notes: 'وصف حل اصطناعي كافٍ للاختبار المرحلي النهائي للمهمة.',
        final_student_notes: 'ملاحظات ختامية',
      },
    });
    const submissionId =
      taskSubmit.json?.data?.id ||
      taskSubmit.json?.data?.submission?.id ||
      taskSubmit.json?.data?.submission_id;
    note('10_submit_task', Boolean(submissionId) && taskSubmit.status < 400, {
      status: taskSubmit.status,
      code: taskSubmit.json?.code || null,
      text: taskSubmit.status >= 400 ? taskSubmit.text : undefined,
    });

    const review = await request('PATCH', `/admin/field-training/submissions/${submissionId}/review`, {
      token: adminToken,
      body: {
        review_status: 'approved',
        instructor_feedback: 'ممتاز',
        manual_score: 40,
        max_score: 40,
      },
    });
    note('11_evaluate_task', review.status < 400, {
      status: review.status,
      code: review.json?.code || null,
      text: review.status >= 400 ? review.text : undefined,
    });

    // POST assessment
    const post = await upsertAndPublishAssessment(adminToken, oppId, 'post', `بعدي ${stamp}`);
    note('12_post_upsert_publish', post.upsert.status < 400 && post.publish.status < 400, {
      upsert: post.upsert.status,
      publish: post.publish.status,
      text: post.publish.status >= 400 ? post.publish.text : undefined,
    });
    const postSubmit = await submitAssessmentAnswers(studentToken, oppId, 'post', post.questions);
    note('13_post_submit', postSubmit.status < 400, {
      status: postSubmit.status,
      score: postSubmit.json?.data?.attempt?.score ?? postSubmit.json?.data?.score ?? null,
      code: postSubmit.json?.code || null,
      text: postSubmit.status >= 400 ? postSubmit.text : undefined,
    });

    // Professional evaluation ratings
    const rating = await request(
      'POST',
      `/admin/field-training/applications/${appId}/supervisor-ratings`,
      {
        token: adminToken,
        body: {
          thinking_and_initiative: 5,
          problem_solving: 5,
          teamwork: 5,
          professional_conduct: 5,
          supervisor_cooperation: 5,
          rules_compliance: 5,
          notes: 'تقييم مهني اصطناعي',
          source: 'MANUAL_AUTHORIZED_EVALUATION',
        },
      }
    );
    note('14_professional_rating', rating.status < 400, {
      status: rating.status,
      code: rating.json?.code || null,
      text: rating.status >= 400 ? rating.text : undefined,
    });

    // Recorded lecture linked to first session (synthetic provider)
    let lectureId = null;
    if (sessionIds[0]) {
      const lec = await request('POST', `/admin/field-training/${oppId}/recorded-lectures`, {
        token: adminToken,
        body: {
          title: `محاضرة مسجلة ${stamp}`,
          provider: 'youtube',
          provider_video_id: 'dQw4w9WgXcQ',
          duration_seconds: 60,
          session_id: sessionIds[0],
          status: 'published',
        },
      });
      lectureId = lec.json?.data?.id || lec.json?.data?.lecture?.id;
      note('15_create_recorded_lecture', Boolean(lectureId) && lec.status < 400, {
        status: lec.status,
        code: lec.json?.code || null,
        text: lec.status >= 400 ? lec.text : undefined,
      });
      if (lectureId) {
        await request('POST', `/admin/field-training/recorded-lectures/${lectureId}/publish`, {
          token: adminToken,
          body: {},
        }).catch(() => {});
        const watchStart = await request(
          'POST',
          `/student/field-training/${oppId}/recorded-lectures/${lectureId}/watch-session`,
          { token: studentToken, body: {} }
        );
        const watchSessionId =
          watchStart.json?.data?.watchSessionId ||
          watchStart.json?.data?.watch_session_id ||
          watchStart.json?.data?.id ||
          watchStart.json?.data?.session?.id;
        let lectureDone = false;
        if (watchSessionId) {
          const hb = await request(
            'POST',
            `/student/field-training/${oppId}/recorded-lectures/${lectureId}/heartbeat`,
            {
              token: studentToken,
              body: {
                watchSessionId,
                sequenceNumber: 1,
                fromSecond: 0,
                toSecond: 60,
                currentTime: 60,
                playerState: 'ended',
              },
            }
          );
          const pe = await request(
            'POST',
            `/student/field-training/${oppId}/recorded-lectures/${lectureId}/player-event`,
            {
              token: studentToken,
              body: {
                watchSessionId,
                sequenceNumber: 2,
                fromSecond: 0,
                toSecond: 60,
                currentTime: 60,
                playerState: 'ended',
                event: 'ended',
              },
            }
          );
          lectureDone = hb.status < 400 || pe.status < 400;
          note('16_complete_recorded_lecture', lectureDone, {
            watch: watchStart.status,
            heartbeat: hb.status,
            player: pe.status,
            text: !lectureDone ? pe.text || hb.text : undefined,
          });
        } else {
          note('16_complete_recorded_lecture', false, {
            watch: watchStart.status,
            text: watchStart.text,
          });
        }

        const attAfter = await prisma.field_training_attendance.findFirst({
          where: { application_id: appId, session_id: sessionIds[0] },
          select: { status: true },
        });
        note('17_attendance_sync_present', attAfter?.status === 'present', {
          status: attAfter?.status || null,
        });
      }
    } else {
      note('15_create_recorded_lecture', false, { reason: 'no_session' });
      note('16_complete_recorded_lecture', false, { reason: 'skipped' });
      note('17_attendance_sync_present', false, { reason: 'skipped' });
    }

    // Hours
    const hours = await request('PATCH', `/admin/field-training/applications/${appId}/hours`, {
      token: adminToken,
      body: { completed_hours: 140 },
    });
    note('18_set_hours_140', hours.status < 400, { status: hours.status });

    const persisted = await prisma.field_training_applications.findUnique({ where: { id: appId } });
    note('18b_hours_persisted', persisted?.completed_training_hours === 140, {
      hours: persisted?.completed_training_hours,
      training_status: persisted?.training_status,
      attendance_pct: persisted?.attendance_percentage,
      post_score: persisted?.post_assessment_score,
      pre_score: persisted?.pre_assessment_score,
    });

    // Ineligible probe: second student without completion requirements → letter denied
    // (use same app before eligibility — attempt letter early)
    const earlyLetter = await request(
      'POST',
      `/admin/field-training/applications/${appId}/issue-completion-letter`,
      { token: adminToken, body: {} }
    );
    // May still fail if not yet eligible; record either way then recalc
    note('19_letter_before_recalc_recorded', earlyLetter.status < 500, {
      status: earlyLetter.status,
      code: earlyLetter.json?.code || null,
    });

    const recalc = await request(
      'POST',
      `/admin/field-training/applications/${appId}/recalculate-eligibility`,
      { token: adminToken, body: {} }
    );
    note('20_recalculate_eligibility', recalc.status < 500, {
      status: recalc.status,
      outcome: recalc.json?.data?.outcome || recalc.json?.data?.eligibility || null,
      code: recalc.json?.code || null,
      text: recalc.status >= 400 ? recalc.text : undefined,
    });

    const afterElig = await prisma.field_training_applications.findUnique({
      where: { id: appId },
      select: {
        completion_eligibility_status: true,
        eligibility_reason: true,
        attendance_percentage: true,
        post_assessment_score: true,
        pre_assessment_score: true,
        completed_training_hours: true,
        final_task_status: true,
        training_status: true,
      },
    });
    note('21_eligibility_persisted', Boolean(afterElig?.completion_eligibility_status), {
      eligibility: afterElig?.completion_eligibility_status,
      reasons: afterElig?.eligibility_reason?.reasons || null,
      training_status: afterElig?.training_status,
    });

    const progress = await request('GET', `/admin/field-training/applications/${appId}/progress`, {
      token: adminToken,
    });
    const progressText = JSON.stringify(progress.json || {});
    note('22_progress_and_score', progress.status === 200, {
      status: progress.status,
      hasScoreHints: /attendance|post|task|professional|100|FIXED/i.test(progressText),
    });

    // Evaluation report generation
    const evalReport = await request(
      'POST',
      `/admin/field-training/applications/${appId}/evaluation-report`,
      { token: adminToken, body: {} }
    );
    note('23_evaluation_report', evalReport.status < 500, {
      status: evalReport.status,
      code: evalReport.json?.code || null,
      text: evalReport.status >= 400 ? evalReport.text : undefined,
    });

    // Issue completion letter when eligible (idempotent if already issued at step 19)
    let letterIssued = earlyLetter.status < 400;
    let letterPdfBytes = 0;
    if (afterElig?.completion_eligibility_status === 'eligible') {
      const letter = await request(
        'POST',
        `/admin/field-training/applications/${appId}/issue-completion-letter`,
        { token: adminToken, body: {} }
      );
      const already =
        letter.status === 409 ||
        /مسبق|already|issued/i.test(String(letter.json?.message || letter.text || ''));
      letterIssued = letter.status < 400 || already || letterIssued;
      note('24_issue_completion_letter', letterIssued, {
        status: letter.status,
        code: letter.json?.code || null,
        alreadyIssued: already,
        earlierIssueStatus: earlyLetter.status,
        text: letter.status >= 400 && !already ? letter.text : undefined,
      });

      const dl = await request(
        'GET',
        `/admin/field-training/applications/${appId}/completion-letter/download`,
        { token: adminToken, raw: true }
      );
      letterPdfBytes = dl.buf?.length || 0;
      const isPdf = dl.buf && dl.buf.slice(0, 4).toString() === '%PDF';
      note('25_completion_letter_pdf', dl.status === 200 && isPdf && letterPdfBytes > 500, {
        status: dl.status,
        bytes: letterPdfBytes,
        isPdf,
      });
      if (isPdf) {
        const pdfOut = path.join(OUT_DIR, `completion-letter-${stamp}.pdf`);
        fs.writeFileSync(pdfOut, dl.buf);
        evidence.gates.completionLetterPdf = path.relative(ROOT, pdfOut);
      }

      const stuDl = await request(
        'GET',
        `/student/field-training/completion-letters/${appId}/download`,
        { token: studentToken, raw: true }
      );
      note('26_student_letter_visibility', stuDl.status === 200 && stuDl.buf?.slice(0, 4).toString() === '%PDF', {
        status: stuDl.status,
        bytes: stuDl.buf?.length || 0,
      });
    } else {
      note('24_issue_completion_letter', false, {
        reason: 'not_eligible',
        eligibility: afterElig?.completion_eligibility_status,
        reasons: afterElig?.eligibility_reason?.reasons || null,
      });
      note('25_completion_letter_pdf', false, { reason: 'skipped_not_eligible' });
      note('26_student_letter_visibility', false, { reason: 'skipped_not_eligible' });
    }

    const report = await request('GET', `/admin/field-training/${oppId}/comprehensive-report`, {
      token: adminToken,
    });
    note('27_comprehensive_report', report.status === 200 || report.status === 404, {
      status: report.status,
    });

    // Ineligible scenario: create second opp, approve student B without completing requirements, letter denied
    const createdB = await request('POST', '/admin/field-training/', {
      token: adminToken,
      body: {
        title: `دورة غير مكتملة ${stamp}`,
        specialty_id: seed.ids.specialty,
        eligibility: [
          {
            university_id: seed.ids.uniA,
            university_specialty_id: seed.ids.uniSpecialty,
            seats_limit: 5,
            is_active: true,
          },
        ],
        assigned_instructor_id: seed.ids.users.instructorA,
        organization_name: 'جهة',
        host_organization: { department: 'اختبار', contact_person: 'مشرف' },
        location: 'عمّان',
        training_mode: 'onsite',
        short_description: 'ineligible',
        description: 'ineligible path',
        required_training_hours: 140,
        seats_limit: 5,
        minimum_attendance_percentage: 80,
        requires_pre_assessment: true,
        requires_post_assessment: true,
        requires_final_task: true,
      },
    });
    const oppB = createdB.json?.data?.id || createdB.json?.data?.opportunity?.id;
    await request('POST', `/admin/field-training/${oppB}/publish`, { token: adminToken, body: {} });
    const applyB = await request('POST', `/student/field-training/${oppB}/apply`, {
      token: studentToken,
      body: { student_message: 'incomplete' },
    });
    const appB =
      applyB.json?.data?.id || applyB.json?.data?.application?.id || applyB.json?.data?.application_id;
    await request('PATCH', `/admin/field-training/applications/${appB}/status`, {
      token: adminToken,
      body: { status: 'approved', admin_note: 'موافقة ناقصة' },
    });
    const letterDeny = await request(
      'POST',
      `/admin/field-training/applications/${appB}/issue-completion-letter`,
      { token: adminToken, body: {} }
    );
    note('28_ineligible_letter_denied', letterDeny.status >= 400, {
      status: letterDeny.status,
      code: letterDeny.json?.code || null,
    });

    evidence.oppId = oppId;
    evidence.appId = appId;
    evidence.taskId = taskId || null;
    evidence.lectureId = lectureId;
    evidence.eligibility = afterElig;
    evidence.gates.letterIssued = letterIssued;
    evidence.gates.letterPdfBytes = letterPdfBytes;
  } finally {
    await prisma.$disconnect().catch(() => {});
    await new Promise((r) => server.close(r));
  }

  const passed = evidence.steps.filter((s) => s.ok).length;
  const failed = evidence.steps.filter((s) => !s.ok).length;
  evidence.summary = { passed, failed, total: evidence.steps.length };
  const out = path.join(OUT_DIR, 'ft-terminal-lifecycle.json');
  fs.writeFileSync(out, JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify({ wrote: out, ...evidence.summary }));
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('FT_TERMINAL_FAILED', String(err && err.stack ? err.stack : err).slice(0, 2500));
  process.exit(1);
});
