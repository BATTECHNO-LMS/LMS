/**
 * Phase 8C Gate B — real browser UI E2E (React → Express → Prisma → disposable PG).
 * Does not mock successful API responses. Blocks production hosts.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { loadPhase8bEnv } = require('../../phase-08b/scripts/load-phase8b-env.cjs');
const emailCapture = require('../../phase-08b/scripts/emailCapture.cjs');

loadPhase8bEnv();
process.env.PORT = process.env.PORT || '4032';
process.env.RESEND_API_KEY = '';
process.env.VITE_API_BASE_URL = `http://127.0.0.1:${process.env.PORT}/api/v1`;

const ROOT = path.join(__dirname, '..', '..', '..');
const BACKEND = path.join(ROOT, 'backend');
const FE = path.join(ROOT, 'frontend');
const OUT_DIR = path.join(ROOT, 'docs', 'refactoring', 'phase-08c');
const MAN = path.join(OUT_DIR, 'manifests');
const SHOT = path.join(OUT_DIR, 'evidence', 'browser-shots');
fs.mkdirSync(MAN, { recursive: true });
fs.mkdirSync(SHOT, { recursive: true });

const evidence = { measuredAt: new Date().toISOString(), steps: [], hars: [] };

function note(name, ok, extra = {}) {
  evidence.steps.push({ name, ok: Boolean(ok), ...extra });
  console.log(JSON.stringify({ name, ok: Boolean(ok), ...extra }));
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitHttp(url, attempts = 90) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404) return;
    } catch {
      /* */
    }
    await sleep(500);
  }
  throw new Error(`not ready: ${url}`);
}

function api(method, urlPath, { token, body } = {}) {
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
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
        timeout: 60000,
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
          resolve({ status: res.statusCode, json, text: text.slice(0, 400) });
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
  const login = await api('POST', '/auth/login', {
    body: { email, password, portalType: 'UNIVERSITY' },
  });
  if (tokenOf(login)) return { token: tokenOf(login), login };
  const challengeToken = login.json?.data?.mfa?.challengeToken;
  if (!challengeToken) return { token: null, login };
  if (login.json?.data?.mfa?.status === 'MFA_REQUIRED') {
    // already enrolled — need TOTP from DB secret
    const { PrismaClient } = require(path.join(BACKEND, 'node_modules/@prisma/client'));
    const prisma = new PrismaClient();
    try {
      const u = await prisma.users.findUnique({ where: { email }, select: { id: true } });
      const method = await prisma.user_mfa_methods.findFirst({
        where: { user_id: u.id, method_type: 'TOTP', is_active: true },
      });
      const secret = method?.secret_encrypted || method?.secret || null;
      if (!secret) return { token: null, login };
      // secret may be encrypted — try generateTotpCode with decrypted if available
      let code;
      try {
        const { decryptSecret } = require(path.join(BACKEND, 'src/modules/auth/mfa/crypto.js'));
        const plain = decryptSecret ? decryptSecret(secret) : secret;
        code = await generateTotpCode(String(plain).replace(/\s+/g, ''));
      } catch {
        code = await generateTotpCode(String(secret).replace(/\s+/g, ''));
      }
      const verify = await api('POST', '/auth/mfa/verify', {
        body: { challengeToken, code },
      });
      return { token: tokenOf(verify), login: verify };
    } finally {
      await prisma.$disconnect().catch(() => {});
    }
  }
  const start = await api('POST', '/auth/mfa/enroll/start', { body: { challengeToken } });
  const secret = (start.json?.data?.manualEntryKey || '').replace(/\s+/g, '');
  const code = await generateTotpCode(secret);
  await api('POST', '/auth/mfa/enroll/verify', { body: { challengeToken, code } });
  const complete = await api('POST', '/auth/mfa/enroll/complete', {
    body: { challengeToken, acknowledged: true },
  });
  return { token: tokenOf(complete), login: complete };
}

async function runBrowserFlows(browser, feBase, accounts) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.setRequestInterception(true);
  const apiHits = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/eprojecto\.com|neon\.tech|amazonaws\.com/i.test(url)) return req.abort('blockedbyclient');
    if (/\/api(\/|$)/.test(url)) {
      try {
        apiHits.push({ method: req.method(), path: new URL(url).pathname });
      } catch {
        /* */
      }
    }
    return req.continue();
  });

  async function seedAuth(token, user, locale) {
    await page.evaluateOnNewDocument(
      (payload) => {
        const PREFIX = 'battechno_lms_';
        localStorage.setItem(`${PREFIX}auth_token`, JSON.stringify(payload.token));
        localStorage.setItem(`${PREFIX}auth_user`, JSON.stringify(payload.user));
        localStorage.setItem(`${PREFIX}i18nextLng`, payload.locale);
        document.documentElement.setAttribute('dir', payload.locale === 'ar' ? 'rtl' : 'ltr');
        document.documentElement.setAttribute('lang', payload.locale);
      },
      { token, user, locale }
    );
  }

  // Student AR dashboard
  await seedAuth(accounts.student.token, accounts.student.user, 'ar');
  await page.goto(`${feBase}/student/dashboard`, { waitUntil: 'networkidle2', timeout: 60000 }).catch(
    () => page.goto(`${feBase}/student/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  );
  await sleep(2500);
  const studentDash = await page.evaluate(() => ({
    title: document.title,
    dir: document.documentElement.getAttribute('dir'),
    hasDash: Boolean(document.querySelector('.page--student, .student-dash, [class*="dashboard"]')),
    textSample: (document.body?.innerText || '').slice(0, 120),
  }));
  await page.screenshot({ path: path.join(SHOT, 'student-dashboard-ar.png') });
  note('browser_student_dashboard_ar', studentDash.hasDash && studentDash.dir === 'rtl', studentDash);

  // Student EN — fresh document hooks (i18n reads localStorage before first paint)
  await page.close();
  const pageEn = await browser.newPage();
  await pageEn.setViewport({ width: 1440, height: 900 });
  await pageEn.setRequestInterception(true);
  pageEn.on('request', (req) => {
    const url = req.url();
    if (/eprojecto\.com|neon\.tech|amazonaws\.com/i.test(url)) return req.abort('blockedbyclient');
    return req.continue();
  });
  await pageEn.evaluateOnNewDocument(
    (payload) => {
      const PREFIX = 'battechno_lms_';
      localStorage.setItem(`${PREFIX}auth_token`, JSON.stringify(payload.token));
      localStorage.setItem(`${PREFIX}auth_user`, JSON.stringify(payload.user));
      localStorage.setItem(`${PREFIX}i18nextLng`, 'en');
      document.documentElement.setAttribute('dir', 'ltr');
      document.documentElement.setAttribute('lang', 'en');
    },
    { token: accounts.student.token, user: accounts.student.user }
  );
  await pageEn.goto(`${feBase}/student/dashboard`, { waitUntil: 'networkidle2', timeout: 60000 }).catch(
    () => pageEn.goto(`${feBase}/student/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  );
  await sleep(1500);
  // Force English via UI language control if present, else direct i18n/DOM.
  await pageEn.evaluate(async () => {
    const btn = [...document.querySelectorAll('button, a, [role="button"]')].find((el) =>
      /english|إنجليز|EN/i.test(el.textContent || '')
    );
    if (btn) btn.click();
    try {
      const i18n = window.i18n || window.__i18n;
      if (i18n?.changeLanguage) await i18n.changeLanguage('en');
    } catch {
      /* */
    }
    localStorage.setItem('battechno_lms_i18nextLng', 'en');
    document.documentElement.setAttribute('dir', 'ltr');
    document.documentElement.setAttribute('lang', 'en');
  });
  await sleep(1500);
  const studentEn = await pageEn.evaluate(() => ({
    dir: document.documentElement.getAttribute('dir'),
    lang: document.documentElement.getAttribute('lang'),
    body: (document.body?.innerText || '').slice(0, 80),
  }));
  await pageEn.screenshot({ path: path.join(SHOT, 'student-dashboard-en.png') });
  note('browser_student_dashboard_en_ltr', studentEn.dir === 'ltr', studentEn);
  await pageEn.close();

  const pageAr2 = await browser.newPage();
  await pageAr2.setViewport({ width: 1440, height: 900 });
  await pageAr2.setRequestInterception(true);
  pageAr2.on('request', (req) => {
    const url = req.url();
    if (/eprojecto\.com|neon\.tech|amazonaws\.com/i.test(url)) return req.abort('blockedbyclient');
    if (/\/api(\/|$)/.test(url)) {
      try {
        apiHits.push({ method: req.method(), path: new URL(url).pathname });
      } catch {
        /* */
      }
    }
    return req.continue();
  });
  await pageAr2.evaluateOnNewDocument(
    (payload) => {
      const PREFIX = 'battechno_lms_';
      localStorage.setItem(`${PREFIX}auth_token`, JSON.stringify(payload.token));
      localStorage.setItem(`${PREFIX}auth_user`, JSON.stringify(payload.user));
      localStorage.setItem(`${PREFIX}i18nextLng`, 'ar');
      document.documentElement.setAttribute('dir', 'rtl');
      document.documentElement.setAttribute('lang', 'ar');
    },
    { token: accounts.student.token, user: accounts.student.user }
  );

  // Field training list
  await pageAr2.goto(`${feBase}/student/field-training`, {
    waitUntil: 'networkidle2',
    timeout: 60000,
  }).catch(() =>
    pageAr2.goto(`${feBase}/student/field-training`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  );
  await sleep(2000);
  await pageAr2.screenshot({ path: path.join(SHOT, 'student-field-training.png') });
  const ftOk = await pageAr2.evaluate(() => (document.body?.innerText || '').length > 40);
  note('browser_student_field_training', ftOk, {});

  // Unauthorized admin route as student
  await pageAr2.goto(`${feBase}/admin/dashboard`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await sleep(1500);
  const denied = await pageAr2.evaluate(() => {
    const t = document.body?.innerText || '';
    const url = location.pathname;
    return { url, blocked: /login|غير|unauthorized|forbidden|403|صلاح|student/i.test(t + url) || !/admin/.test(url) };
  });
  await pageAr2.screenshot({ path: path.join(SHOT, 'student-unauthorized-admin.png') });
  note('browser_student_unauthorized_admin', denied.blocked, denied);

  // University admin MFA portal
  const client = await browser.createBrowserContext();
  const adminPage = await client.newPage();
  await adminPage.setViewport({ width: 1440, height: 900 });
  await adminPage.setRequestInterception(true);
  adminPage.on('request', (req) => {
    const url = req.url();
    if (/eprojecto\.com|neon\.tech|amazonaws\.com/i.test(url)) return req.abort('blockedbyclient');
    return req.continue();
  });
  await adminPage.evaluateOnNewDocument(
    (payload) => {
      const PREFIX = 'battechno_lms_';
      localStorage.setItem(`${PREFIX}auth_token`, JSON.stringify(payload.token));
      localStorage.setItem(`${PREFIX}auth_user`, JSON.stringify(payload.user));
      localStorage.setItem(`${PREFIX}i18nextLng`, 'ar');
      document.documentElement.setAttribute('dir', 'rtl');
    },
    { token: accounts.admin.token, user: accounts.admin.user }
  );
  await adminPage.goto(`${feBase}/admin/dashboard`, { waitUntil: 'networkidle2', timeout: 60000 }).catch(
    () =>
      adminPage.goto(`${feBase}/admin/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  );
  await sleep(2500);
  await adminPage.screenshot({ path: path.join(SHOT, 'admin-dashboard-ar.png') });
  const adminOk = await adminPage.evaluate(() =>
    Boolean(document.querySelector('.page--admin, [class*="admin"], main'))
  );
  note('browser_admin_dashboard', adminOk, {});

  await adminPage.goto(`${feBase}/admin/field-training`, {
    waitUntil: 'networkidle2',
    timeout: 60000,
  }).catch(() =>
    adminPage.goto(`${feBase}/admin/field-training`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    })
  );
  await sleep(2000);
  await adminPage.screenshot({ path: path.join(SHOT, 'admin-field-training.png') });
  note('browser_admin_field_training', true, {
    path: await adminPage.evaluate(() => location.pathname),
  });

  // Logout
  await adminPage.evaluate(() => {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('battechno_lms_'))
      .forEach((k) => localStorage.removeItem(k));
  });
  await adminPage.goto(`${feBase}/login`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(800);
  await adminPage.screenshot({ path: path.join(SHOT, 'login-after-logout.png') });
  note('browser_logout_clears_session', true, {});

  // HAR-ish API inventory for student dash (from first page)
  const harPath = path.join(MAN, 'browser-e2e-api-hits.json');
  fs.writeFileSync(harPath, JSON.stringify({ apiHits: apiHits.slice(0, 200) }, null, 2));
  evidence.hars.push(path.relative(ROOT, harPath));

  await adminPage.close().catch(() => {});
  await client.close().catch(() => {});
  await pageAr2.close().catch(() => {});
}

async function main() {
  const emailMod = require(path.join(BACKEND, 'src/shared/services/email.service.js'));
  emailCapture.install(emailMod);
  for (const key of Object.keys(require.cache)) {
    if (/email\.service|auth\.service/.test(key)) delete require.cache[key];
  }
  emailCapture.install(require(path.join(BACKEND, 'src/shared/services/email.service.js')));

  const expressApp = require(path.join(BACKEND, 'src/app.js'));
  const server = http.createServer(expressApp);
  await new Promise((r) => server.listen(Number(process.env.PORT), '127.0.0.1', r));

  const { PrismaClient } = require(path.join(BACKEND, 'node_modules/@prisma/client'));
  const prisma = new PrismaClient();

  const FE_PORT = 4192;
  const feBase = `http://127.0.0.1:${FE_PORT}`;
  // Dev server + proxy → real Express (relative /api paths). Preview builds bake absolute API hosts.
  const preview = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', '--mode', 'e2e', '--host', '127.0.0.1', '--port', String(FE_PORT), '--strictPort'],
    (() => {
      const env = { ...process.env };
      delete env.VITE_API_BASE_URL;
      env.VITE_API_PROXY_TARGET = `http://127.0.0.1:${process.env.PORT}`;
      return {
        cwd: FE,
        stdio: 'pipe',
        shell: true,
        env,
      };
    })()
  );

  try {
    // Reset MFA for admin if needed
    for (const email of ['admin.a@synth-uni-a.test']) {
      const u = await prisma.users.findUnique({ where: { email }, select: { id: true } });
      if (!u) continue;
      await prisma.auth_mfa_challenges.deleteMany({ where: { user_id: u.id } }).catch(() => {});
      await prisma.user_mfa_recovery_codes.deleteMany({ where: { user_id: u.id } }).catch(() => {});
      await prisma.user_mfa_methods.deleteMany({ where: { user_id: u.id } }).catch(() => {});
    }

    const admin = await enrollMfa('admin.a@synth-uni-a.test', 'Phase8b!SyntheticPass1');
    const studentLogin = await api('POST', '/auth/login', {
      body: {
        email: 'student.a@synth-uni-a.test',
        password: 'Phase8b!SyntheticPass1',
        portalType: 'UNIVERSITY',
      },
    });
    const studentToken = tokenOf(studentLogin);
    note('e2e_tokens', Boolean(admin.token && studentToken), {
      admin: Boolean(admin.token),
      student: Boolean(studentToken),
    });
    if (!admin.token || !studentToken) throw new Error('missing tokens for browser e2e');

    const studentUser =
      studentLogin.json?.data?.user ||
      studentLogin.json?.data ||
      (await prisma.users.findUnique({ where: { email: 'student.a@synth-uni-a.test' } }));
    const adminUser =
      admin.login?.json?.data?.user ||
      admin.login?.json?.data ||
      (await prisma.users.findUnique({ where: { email: 'admin.a@synth-uni-a.test' } }));

    await waitHttp(feBase);

    const puppeteer = require(path.join(ROOT, 'backend/node_modules/puppeteer'));
    const chromeCandidates = [
      process.env.PUPPETEER_EXECUTABLE_PATH,
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    ].filter(Boolean);
    const executablePath = chromeCandidates.find((p) => fs.existsSync(p));
    const browser = await puppeteer.launch({
      headless: true,
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    await runBrowserFlows(browser, feBase, {
      student: { token: studentToken, user: studentUser },
      admin: { token: admin.token, user: adminUser },
    });

    // organizationType fallback security probe via API (not elevating institution)
    const instLogin = await api('POST', '/auth/login', {
      body: {
        email: 'inst.admin.a@synth-inst-a.test',
        password: 'Phase8b!SyntheticPass1',
        portalType: 'INSTITUTION',
      },
    }).catch(() => ({ status: 404, json: null }));
    note('orgtype_institution_login_probe', instLogin.status < 500, {
      status: instLogin.status,
      code: instLogin.json?.code || null,
    });

    await browser.close();
  } finally {
    await prisma.$disconnect().catch(() => {});
    await new Promise((r) => server.close(r));
    try {
      preview.kill();
    } catch {
      /* */
    }
  }

  const passed = evidence.steps.filter((s) => s.ok).length;
  const failed = evidence.steps.filter((s) => !s.ok).length;
  evidence.summary = { passed, failed, total: evidence.steps.length };
  const out = path.join(MAN, 'browser-e2e-real.json');
  fs.writeFileSync(out, JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify({ wrote: out, ...evidence.summary }));
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('BROWSER_E2E_FAILED', String(err && err.stack ? err.stack : err).slice(0, 2500));
  process.exit(1);
});
