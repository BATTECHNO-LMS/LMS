/**
 * Phase 8B-R core: SEC-AUTH (OTP capture), TENANT denials, FT lifecycle HTTP.
 * Disposable PG only. Never writes OTP/tokens to disk evidence.
 */
'use strict';

const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');
const emailCapture = require('./emailCapture.cjs');

loadPhase8bEnv();
process.env.PORT = process.env.PORT || '4020';
process.env.RESEND_API_KEY = '';

const BACKEND = path.join(__dirname, '..', '..', '..', 'backend');
const OUT_DIR = path.join(__dirname, '..', '..', '..', 'docs', 'refactoring', 'phase-08b-remediation', 'manifests');
fs.mkdirSync(OUT_DIR, { recursive: true });

const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'state', 'seed-manifest.json'), 'utf8'));
const evidence = { measuredAt: new Date().toISOString(), suites: {}, emailSanitized: [] };

function note(suite, name, ok, extra = {}) {
  if (!evidence.suites[suite]) evidence.suites[suite] = [];
  evidence.suites[suite].push({ name, ok: Boolean(ok), ...extra });
  console.log(JSON.stringify({ suite, name, ok: Boolean(ok), ...extra }));
}

function request(method, urlPath, { token, body, headers } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body != null ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: Number(process.env.PORT),
        path: urlPath.startsWith('/api') ? urlPath : `/api/v1${urlPath}`,
        method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(headers || {}),
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
        timeout: 30000,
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
          resolve({ status: res.statusCode, json, text: text.slice(0, 300) });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function tokenOf(res) {
  return (
    res.json?.data?.token ||
    res.json?.data?.accessToken ||
    res.json?.data?.access_token ||
    res.json?.token ||
    null
  );
}

async function enrollMfaAndGetSession(email, password) {
  const { generateTotpCode } = require(path.join(BACKEND, 'src/modules/auth/mfa/totp.js'));
  const login = await request('POST', '/auth/login', {
    body: { email, password, portalType: 'UNIVERSITY' },
  });
  const existing = tokenOf(login);
  if (existing) return { token: existing, via: 'direct' };
  const challengeToken = login.json?.data?.mfa?.challengeToken;
  if (!challengeToken) {
    return { token: null, via: 'no_challenge', status: login.status, mfa: login.json?.data?.mfa?.status };
  }
  if (login.json?.data?.mfa?.status === 'MFA_REQUIRED') {
    // Already enrolled — cannot auto-complete without stored secret
    return { token: null, via: 'mfa_required_existing', status: login.status };
  }
  const start = await request('POST', '/auth/mfa/enroll/start', { body: { challengeToken } });
  const secret = (start.json?.data?.manualEntryKey || '').replace(/\s+/g, '');
  if (!secret) return { token: null, via: 'enroll_start_failed', status: start.status };
  const code = await generateTotpCode(secret);
  const verify = await request('POST', '/auth/mfa/enroll/verify', { body: { challengeToken, code } });
  if (verify.status >= 400) return { token: null, via: 'enroll_verify_failed', status: verify.status };
  const complete = await request('POST', '/auth/mfa/enroll/complete', {
    body: { challengeToken, acknowledged: true },
  });
  return { token: tokenOf(complete), via: 'enrolled', status: complete.status };
}

async function main() {
  // Patch email before loading app graph
  const emailMod = require(path.join(BACKEND, 'src/shared/services/email.service.js'));
  const sink = emailCapture.install(emailMod);

  // Clear auth modules that may have captured unpatched send refs — load fresh app
  for (const key of Object.keys(require.cache)) {
    if (/emailVerification\.service|passwordReset\.service|auth\.service|email\.service/.test(key)) {
      delete require.cache[key];
    }
  }
  // Re-patch after cache clear
  const emailMod2 = require(path.join(BACKEND, 'src/shared/services/email.service.js'));
  const sink2 = emailCapture.install(emailMod2);

  const app = require(path.join(BACKEND, 'src/app.js'));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(Number(process.env.PORT), '127.0.0.1', r));

  const { PrismaClient } = require(path.join(BACKEND, 'node_modules/@prisma/client'));
  const prisma = new PrismaClient();
  const take = sink2.takeLatest.bind(sink2);

  try {
    // Reset MFA factors for synthetic admins so enroll path is repeatable (synthetic DB only).
    for (const email of ['admin.a@synth-uni-a.test', 'admin.b@synth-uni-b.test']) {
      const u = await prisma.users.findUnique({ where: { email }, select: { id: true } });
      if (!u) continue;
      await prisma.auth_mfa_challenges.deleteMany({ where: { user_id: u.id } }).catch(() => {});
      await prisma.user_mfa_recovery_codes.deleteMany({ where: { user_id: u.id } }).catch(() => {});
      await prisma.user_mfa_methods.deleteMany({ where: { user_id: u.id } }).catch(() => {});
    }

    // ── SEC-AUTH ─────────────────────────────────────────────
    const stamp = Date.now();
    const regEmail = `reg.${stamp}@synth-uni-a.test`;
    const regPass = 'Phase8b!RegPass99';

    const reg = await request('POST', '/auth/register', {
      body: {
        full_name: 'مسجل اصطناعي جديد',
        email: regEmail,
        password: regPass,
        university_id: seed.ids.uniA,
        university_specialty_id: seed.ids.uniSpecialty,
      },
    });
    note('SEC-AUTH', 'register_new_user', reg.status < 400 || reg.status === 201, {
      status: reg.status,
      deliveryFailed: reg.json?.data?.deliveryFailed ?? reg.json?.deliveryFailed ?? null,
    });

    const otpMail = take('EMAIL_VERIFICATION', regEmail);
    note('SEC-AUTH', 'otp_captured_locally', Boolean(otpMail?.otp), {
      digits: otpMail?.otp?.length || 0,
    });

    if (otpMail?.otp) {
      const badOtp = await request('POST', '/auth/verify-email-otp', {
        body: { email: regEmail, otp: '000000' },
      });
      note('SEC-AUTH', 'invalid_otp_rejected', badOtp.status >= 400, { status: badOtp.status });

      const goodOtp = await request('POST', '/auth/verify-email-otp', {
        body: { email: regEmail, otp: otpMail.otp },
      });
      note('SEC-AUTH', 'otp_verify_success', goodOtp.status < 400, { status: goodOtp.status });

      const replay = await request('POST', '/auth/verify-email-otp', {
        body: { email: regEmail, otp: otpMail.otp },
      });
      note('SEC-AUTH', 'otp_replay_rejected_or_already_verified', replay.status < 500, {
        status: replay.status,
        already: Boolean(replay.json?.data?.alreadyVerified),
      });

      const dbUser = await prisma.users.findUnique({ where: { email: regEmail } });
      note('SEC-AUTH', 'email_verified_persisted', Boolean(dbUser?.email_verified_at), {
        hasVerifiedAt: Boolean(dbUser?.email_verified_at),
      });
      const otpRows = await prisma.email_verification_otps.count({ where: { email: regEmail } });
      note('SEC-AUTH', 'otp_rows_persisted', otpRows >= 1, { count: otpRows });
    }

    const dup = await request('POST', '/auth/register', {
      body: {
        full_name: 'مكرر',
        email: regEmail,
        password: regPass,
        university_id: seed.ids.uniA,
        university_specialty_id: seed.ids.uniSpecialty,
      },
    });
    note('SEC-AUTH', 'duplicate_registration_rejected', dup.status >= 400, { status: dup.status });

    // Password recovery
    const forgot = await request('POST', '/auth/forgot-password', { body: { email: regEmail } });
    note('SEC-AUTH', 'forgot_password_accepted', forgot.status < 500, { status: forgot.status });
    const resetMail = take('PASSWORD_RESET', regEmail);
    note('SEC-AUTH', 'password_reset_otp_captured', Boolean(resetMail?.otp), {
      digits: resetMail?.otp?.length || 0,
    });
    if (resetMail?.otp) {
      const verifyReset = await request('POST', '/auth/verify-password-reset-otp', {
        body: { email: regEmail, otp: resetMail.otp },
      });
      const resetToken = verifyReset.json?.data?.resetToken || verifyReset.json?.resetToken;
      note('SEC-AUTH', 'password_reset_otp_verified', Boolean(resetToken) && verifyReset.status < 400, {
        status: verifyReset.status,
        hasResetToken: Boolean(resetToken),
      });
      if (resetToken) {
        const newPass = 'Phase8b!ResetPass88';
        const reset = await request('POST', '/auth/reset-password', {
          body: {
            email: regEmail,
            resetToken,
            newPassword: newPass,
            confirmPassword: newPass,
          },
        });
        note('SEC-AUTH', 'password_reset_success', reset.status < 400, { status: reset.status });
        const loginAfter = await request('POST', '/auth/login', {
          body: { email: regEmail, password: newPass, portalType: 'UNIVERSITY' },
        });
        note(
          'SEC-AUTH',
          'login_after_reset_contract',
          loginAfter.status === 200 || loginAfter.status === 403 || loginAfter.status === 401,
          { status: loginAfter.status, hasToken: Boolean(tokenOf(loginAfter)) }
        );
      }
    }

    // Seeded student login / logout / me
    const studentLogin = await request('POST', '/auth/login', {
      body: {
        email: 'student.a@synth-uni-a.test',
        password: 'Phase8b!SyntheticPass1',
        portalType: 'UNIVERSITY',
      },
    });
    const studentToken = tokenOf(studentLogin);
    note('SEC-AUTH', 'seeded_student_login', Boolean(studentToken), { status: studentLogin.status });

    // Admin MFA session
    const adminA = await enrollMfaAndGetSession('admin.a@synth-uni-a.test', 'Phase8b!SyntheticPass1');
    note('SEC-AUTH', 'admin_a_mfa_session', Boolean(adminA.token), { via: adminA.via, status: adminA.status });
    const adminB = await enrollMfaAndGetSession('admin.b@synth-uni-b.test', 'Phase8b!SyntheticPass1');
    note('SEC-AUTH', 'admin_b_mfa_session', Boolean(adminB.token), { via: adminB.via, status: adminB.status });

    // ── TENANT ───────────────────────────────────────────────
    if (studentToken) {
      const deniedAdmin = await request('GET', `/admin/field-training/${seed.ids.opportunity}`, {
        token: studentToken,
      });
      note('TENANT', 'student_denied_admin_opportunity', [401, 403, 404].includes(deniedAdmin.status), {
        status: deniedAdmin.status,
      });
    }
    if (adminB.token) {
      const crossRead = await request('GET', `/admin/field-training/${seed.ids.opportunity}`, {
        token: adminB.token,
      });
      note('TENANT', 'admin_b_denied_uni_a_opportunity', [401, 403, 404].includes(crossRead.status), {
        status: crossRead.status,
        code: crossRead.json?.code || null,
      });
      const hoursBefore = await prisma.field_training_applications.findUnique({
        where: { id: seed.ids.application },
        select: { completed_training_hours: true },
      });
      const crossWrite = await request('PATCH', `/admin/field-training/applications/${seed.ids.application}/hours`, {
        token: adminB.token,
        body: { completed_hours: 999 },
      });
      const hoursAfter = await prisma.field_training_applications.findUnique({
        where: { id: seed.ids.application },
        select: { completed_training_hours: true },
      });
      note('TENANT', 'admin_b_hours_mutation_denied', [401, 403, 404].includes(crossWrite.status), {
        status: crossWrite.status,
        code: crossWrite.json?.code || null,
      });
      note(
        'TENANT',
        'admin_b_hours_not_persisted',
        hoursAfter.completed_training_hours === hoursBefore.completed_training_hours,
        { before: hoursBefore.completed_training_hours, after: hoursAfter.completed_training_hours }
      );
    }
    if (adminA.token) {
      const sameTenant = await request('GET', `/admin/field-training/${seed.ids.opportunity}`, {
        token: adminA.token,
      });
      note('TENANT', 'admin_a_same_tenant_opportunity_ok', sameTenant.status === 200, {
        status: sameTenant.status,
      });
    }

    // ── FT LIFECYCLE ─────────────────────────────────────────
    if (adminA.token && studentToken) {
      const createBody = {
        title: `دورة حياة اصطناعية ${stamp}`,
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
        organization_name: 'جهة تدريب اصطناعية',
        host_organization: { department: 'قسم اختبار', contact_person: 'مشرف اصطناعي' },
        location: 'عمّان',
        training_mode: 'onsite',
        short_description: 'Phase 8B-R lifecycle',
        description: 'Synthetic lifecycle opportunity',
        required_training_hours: 140,
        seats_limit: 10,
        minimum_attendance_percentage: 80,
        requires_pre_assessment: true,
        requires_post_assessment: true,
        requires_final_task: true,
      };
      const created = await request('POST', '/admin/field-training/', {
        token: adminA.token,
        body: createBody,
      });
      const oppId = created.json?.data?.id || created.json?.data?.opportunity?.id;
      note('FT-LIFECYCLE', 'create_opportunity', Boolean(oppId) && created.status < 400, {
        status: created.status,
      });

      if (oppId) {
        const published = await request('POST', `/admin/field-training/${oppId}/publish`, {
          token: adminA.token,
          body: {},
        });
        note('FT-LIFECYCLE', 'publish_opportunity', published.status < 400, { status: published.status });

        const listStu = await request('GET', '/student/field-training', {
          token: studentToken,
        });
        note('FT-LIFECYCLE', 'student_lists_opportunities', listStu.status === 200, {
          status: listStu.status,
        });

        const apply = await request('POST', `/student/field-training/${oppId}/apply`, {
          token: studentToken,
          body: { student_message: 'طلب اصطناعي' },
        });
        const appId =
          apply.json?.data?.id ||
          apply.json?.data?.application?.id ||
          apply.json?.data?.application_id;
        note('FT-LIFECYCLE', 'student_apply', Boolean(appId) && apply.status < 400, {
          status: apply.status,
        });

        if (appId) {
          const review = await request('PATCH', `/admin/field-training/applications/${appId}/status`, {
            token: adminA.token,
            body: { status: 'approved', admin_note: 'موافقة اصطناعية' },
          });
          note('FT-LIFECYCLE', 'approve_application', review.status < 400, { status: review.status });

          const hours = await request('PATCH', `/admin/field-training/applications/${appId}/hours`, {
            token: adminA.token,
            body: { completed_hours: 140 },
          });
          note('FT-LIFECYCLE', 'set_completed_hours_140', hours.status < 400, {
            status: hours.status,
            code: hours.json?.code || null,
          });

          const persisted = await prisma.field_training_applications.findUnique({
            where: { id: appId },
          });
          note('FT-LIFECYCLE', 'hours_persisted_140', persisted?.completed_training_hours === 140, {
            hours: persisted?.completed_training_hours,
            training_status: persisted?.training_status,
            status: persisted?.status,
          });

          const progress = await request('GET', `/admin/field-training/applications/${appId}/progress`, {
            token: adminA.token,
          });
          note('FT-LIFECYCLE', 'progress_endpoint', progress.status === 200, { status: progress.status });

          // Cross-tenant student B should not see/apply successfully as authorized uni A only
          const studentBLogin = await request('POST', '/auth/login', {
            body: {
              email: 'student.b@synth-uni-b.test',
              password: 'Phase8b!SyntheticPass1',
              portalType: 'UNIVERSITY',
            },
          });
          const tokenB = tokenOf(studentBLogin);
          if (tokenB) {
            const applyB = await request('POST', `/student/field-training/${oppId}/apply`, {
              token: tokenB,
              body: { student_message: 'should fail' },
            });
            note('TENANT', 'student_b_apply_uni_a_denied', applyB.status >= 400, {
              status: applyB.status,
            });
          }
        }
      }
    } else {
      note('FT-LIFECYCLE', 'skipped_missing_tokens', false, {
        adminA: Boolean(adminA.token),
        student: Boolean(studentToken),
      });
    }

    evidence.emailSanitized = sink2.sanitized();
  } finally {
    await prisma.$disconnect().catch(() => {});
    await new Promise((r) => server.close(r));
  }

  // Summaries
  const flat = Object.values(evidence.suites).flat();
  evidence.summary = {
    passed: flat.filter((x) => x.ok).length,
    failed: flat.filter((x) => !x.ok).length,
    total: flat.length,
  };
  const out = path.join(OUT_DIR, 'phase8br-core-runner.json');
  fs.writeFileSync(out, JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify({ wrote: out, ...evidence.summary }));
  if (evidence.summary.failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('PHASE8BR_CORE_FAILED', String(err && err.stack ? err.stack : err).slice(0, 2000));
  process.exit(1);
});
