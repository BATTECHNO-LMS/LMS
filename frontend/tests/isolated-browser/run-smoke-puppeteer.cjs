/**
 * Isolated authenticated route smoke using backend puppeteer.
 * Fail-closed: aborts eprojecto.com / neon.tech; mocks /api/* only.
 */
'use strict';

const path = require('path');
const { spawn } = require('child_process');
const { SYNTH_OPP_ID } = require('./mockApi.cjs');

const FE_ROOT = path.join(__dirname, '../..');
const PREVIEW_PORT = 4179;
const BASE = `http://127.0.0.1:${PREVIEW_PORT}`;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForPreview(url, attempts = 40) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 200) return;
    } catch {
      /* retry */
    }
    await sleep(500);
  }
  throw new Error(`Preview not ready: ${url}`);
}

async function withPage(browser, role, pathName) {
  const page = await browser.newPage();
  const blocked = [];
  const pageErrors = [];

  page.on('requestfailed', (req) => {
    const u = req.url();
    if (/eprojecto\.com|neon\.tech/i.test(u)) blocked.push(u);
  });
  page.on('pageerror', (err) => pageErrors.push(String(err?.message || err)));

  // Puppeteer request interception adapted from Playwright helpers
  await page.setRequestInterception(true);
  const { adminUser, studentUser, envelope } = require('./fixtures/users.cjs');
  const user = role === 'student' ? studentUser : adminUser;
  const BLOCKED = /eprojecto\.com|neon\.tech|amazonaws\.com|battechno/i;

  page.on('request', (req) => {
    const url = req.url();
    if (BLOCKED.test(url)) return req.abort('blockedbyclient');
    if (!/\/api(\/|$)/.test(url)) return req.continue();
    let pathname = '/';
    try {
      pathname = new URL(url).pathname;
    } catch {
      return req.abort('failed');
    }
    const respond = (data, status = 200) =>
      req.respond({
        status,
        contentType: 'application/json',
        body: JSON.stringify(envelope(data)),
      });

    if (pathname === '/api/auth/me' || pathname.endsWith('/auth/me')) return respond({ user });
    if (pathname.includes('/auth/session')) return respond({ ok: true, idleMinutes: 30 });
    if (pathname.includes('/auth/mfa/status')) return respond({ enabled: false });
    if (pathname.includes('/notifications') || pathname.includes('/unread')) {
      return respond({ count: 0, items: [] });
    }
    if (pathname.includes('/popups') || pathname.includes('/announcements') || pathname.includes('/onboarding')) {
      return respond({ items: [], active: null });
    }
    if (pathname.includes('/field-training') && pathname.includes(SYNTH_OPP_ID)) {
      return respond({
        opportunity: {
          id: SYNTH_OPP_ID,
          title: 'Synthetic Field Training Opportunity',
          status: 'published',
          university: { id: 'synth-uni-001', name: 'Synthetic University' },
        },
        application: {
          id: 'synth-app-001',
          status: 'approved',
          training_status: 'in_training',
          opportunity_id: SYNTH_OPP_ID,
        },
        progress: { next_action: { code: 'continue' } },
        summary: { applications: 0, sessions: 0 },
      });
    }
    if (pathname.includes('/field-training')) {
      return respond({
        opportunities: [{ id: SYNTH_OPP_ID, title: 'Synthetic Field Training Opportunity' }],
        items: [{ id: SYNTH_OPP_ID, title: 'Synthetic Field Training Opportunity' }],
      });
    }
    if (pathname.includes('/dashboard')) return respond({ cards: [], summary: {} });
    return respond({});
  });

  await page.evaluateOnNewDocument(
    (payload) => {
      const PREFIX = 'battechno_lms_';
      localStorage.setItem(`${PREFIX}auth_token`, JSON.stringify(payload.token));
      localStorage.setItem(`${PREFIX}auth_user`, JSON.stringify(payload.user));
      localStorage.setItem(`${PREFIX}tenant_scope`, JSON.stringify(null));
    },
    { token: 'synth-isolated-token-not-for-production', user }
  );

  await page.goto(`${BASE}${pathName}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(1500);
  const bodyText = await page.evaluate(() => document.body?.innerText || '');
  await page.close();
  return { blocked, pageErrors, bodyLength: bodyText.length, bodySnippet: bodyText.slice(0, 120) };
}

async function main() {
  let puppeteer;
  try {
    puppeteer = require(path.join(FE_ROOT, '../backend/node_modules/puppeteer'));
  } catch {
    console.error('BLOCKED: backend puppeteer not available');
    process.exit(2);
  }

  const preview = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    { cwd: FE_ROOT, stdio: 'pipe', shell: true }
  );

  let exitCode = 0;
  try {
    await waitForPreview(BASE);
    const chromeCandidates = [
      process.env.PUPPETEER_EXECUTABLE_PATH,
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      process.env.LOCALAPPDATA &&
        `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1255\\chrome-win64\\chrome.exe`,
    ].filter(Boolean);
    const fs = require('fs');
    const executablePath = chromeCandidates.find((p) => {
      try {
        return fs.existsSync(p);
      } catch {
        return false;
      }
    });
    const browser = await puppeteer.launch({
      headless: true,
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    const results = [];
    results.push({
      name: 'admin_ft_manage',
      ...(await withPage(
        browser,
        'admin',
        `/admin/field-training/opportunities/${SYNTH_OPP_ID}/manage`
      )),
    });
    results.push({
      name: 'student_ft_detail',
      ...(await withPage(browser, 'student', `/student/field-training/${SYNTH_OPP_ID}`)),
    });
    results.push({
      name: 'public_home',
      ...(await withPage(browser, 'admin', '/')),
    });

    await browser.close();

    for (const r of results) {
      const ok =
        r.blocked.length === 0 &&
        r.bodyLength > 20 &&
        r.pageErrors.filter((e) => !/ChunkLoadError|Loading chunk/i.test(e)).length === 0;
      console.log(
        `${ok ? 'PASS' : 'FAIL'} ${r.name} body=${r.bodyLength} blocked=${r.blocked.length} errors=${r.pageErrors.length}`
      );
      if (!ok) {
        console.log(JSON.stringify(r, null, 2));
        exitCode = 1;
      }
    }
  } catch (err) {
    console.error('SMOKE_ERROR', err?.message || err);
    exitCode = 1;
  } finally {
    preview.kill('SIGTERM');
  }
  process.exit(exitCode);
}

main();
