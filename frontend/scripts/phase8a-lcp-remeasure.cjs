/**
 * Phase 8A — focused LCP/CLS remasure with buffered PerformanceObservers.
 * Laboratory only; mock API; not field INP.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const FE_ROOT = path.join(__dirname, '..');
const OUT = path.join(FE_ROOT, '../docs/refactoring/phase-08/manifests/browser-lcp-remeasure.json');
const PREVIEW_PORT = 4189;
const BASE = `http://127.0.0.1:${PREVIEW_PORT}`;
const SYNTH_OPP_ID = '00000000-0000-4000-8000-000000000101';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForPreview(url, attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* */
    }
    await sleep(500);
  }
  throw new Error('preview not ready');
}

function envelope(data) {
  return { success: true, data, meta: { synthetic: true } };
}

function median(arr) {
  const s = [...arr].filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

async function measure(browser, routePath, role) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.setRequestInterception(true);
  const { adminUser, studentUser } = require('../tests/isolated-browser/fixtures/users.cjs');
  const user = role === 'student' ? studentUser : adminUser;
  const BLOCKED = /eprojecto\.com|neon\.tech|amazonaws\.com/i;
  let apiCount = 0;
  page.on('request', (req) => {
    const url = req.url();
    if (BLOCKED.test(url)) return req.abort('blockedbyclient');
    if (!/\/api(\/|$)/.test(url)) return req.continue();
    apiCount += 1;
    let pathname = '/';
    try {
      pathname = new URL(url).pathname;
    } catch {
      return req.abort('failed');
    }
    const respond = (data) =>
      req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(envelope(data)) });
    if (pathname.includes('/auth/me')) return respond({ user });
    if (pathname.includes('/auth/session')) return respond({ ok: true, idleMinutes: 30 });
    if (pathname.includes('/notifications') || pathname.includes('/unread')) return respond({ count: 0, items: [] });
    if (pathname.includes('/field-training')) {
      return respond({
        opportunity: { id: SYNTH_OPP_ID, title: 'Synthetic FT', status: 'published' },
        application: { id: 'a1', status: 'approved', training_status: 'in_training' },
        opportunities: [{ id: SYNTH_OPP_ID, title: 'Synthetic FT' }],
        items: [],
        progress: {},
        summary: {},
      });
    }
    if (pathname.includes('/dashboard')) return respond({ cards: [], summary: {} });
    return respond({});
  });

  await page.evaluateOnNewDocument(
    (payload) => {
      window.__p8aVitals = { lcp: null, cls: 0, longTasks: 0, longTaskMs: 0, paints: {} };
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const last = entries[entries.length - 1];
          if (last) window.__p8aVitals.lcp = last.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      } catch {
        /* */
      }
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (!e.hadRecentInput) window.__p8aVitals.cls += e.value || 0;
          }
        }).observe({ type: 'layout-shift', buffered: true });
      } catch {
        /* */
      }
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            window.__p8aVitals.longTasks += 1;
            window.__p8aVitals.longTaskMs += e.duration || 0;
          }
        }).observe({ type: 'longtask', buffered: true });
      } catch {
        /* */
      }
      if (payload.user) {
        const PREFIX = 'battechno_lms_';
        localStorage.setItem(`${PREFIX}auth_token`, JSON.stringify(payload.token));
        localStorage.setItem(`${PREFIX}auth_user`, JSON.stringify(payload.user));
        localStorage.setItem(`${PREFIX}i18nextLng`, 'ar');
      }
    },
    { token: 'synth-isolated-token-not-for-production', user: role ? user : null }
  );

  const t0 = Date.now();
  await page.goto(`${BASE}${routePath}`, { waitUntil: 'networkidle2', timeout: 45000 }).catch(async () => {
    await page.goto(`${BASE}${routePath}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  });
  await sleep(3000);
  // force LCP finalize by interacting lightly
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));

  const vitals = await page.evaluate(() => {
    const paints = performance.getEntriesByType('paint');
    const nav = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource');
    const v = window.__p8aVitals || {};
    return {
      lcpMs: v.lcp,
      cls: v.cls,
      longTasks: v.longTasks,
      longTaskMs: v.longTaskMs,
      fcpMs: paints.find((p) => p.name === 'first-contentful-paint')?.startTime ?? null,
      dclMs: nav?.domContentLoadedEventEnd ?? null,
      loadMs: nav?.loadEventEnd ?? null,
      transferSizeSum: resources.reduce((a, r) => a + (r.transferSize || 0), 0),
      encodedBodySizeSum: resources.reduce((a, r) => a + (r.encodedBodySize || 0), 0),
      resourceCount: resources.length,
      domNodes: document.getElementsByTagName('*').length,
      reactHook: Boolean(window.__REACT_DEVTOOLS_GLOBAL_HOOK__),
    };
  });

  // React commit laboratory estimate via Performance measures if present
  const reactMeasures = await page.evaluate(() => {
    const marks = performance.getEntriesByType('measure').filter((m) => /react|commit|render/i.test(m.name));
    return {
      count: marks.length,
      totalMs: marks.reduce((a, m) => a + m.duration, 0),
      names: marks.slice(0, 20).map((m) => ({ name: m.name, duration: m.duration })),
    };
  });

  let heap = null;
  try {
    const cdp = await page.createCDPSession();
    const h = await cdp.send('Runtime.getHeapUsage');
    heap = { usedMb: +(h.usedSize / 1048576).toFixed(2), totalMb: +(h.totalSize / 1048576).toFixed(2) };
  } catch {
    heap = null;
  }

  const wallMs = Date.now() - t0;
  await page.close();
  return { ...vitals, apiCount, wallMs, heap, reactMeasures };
}

async function main() {
  const puppeteer = require(path.join(FE_ROOT, '../backend/node_modules/puppeteer'));
  const preview = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    { cwd: FE_ROOT, stdio: 'pipe', shell: true }
  );
  const routes = [
    { key: 'public_home', path: '/', role: null },
    { key: 'student_dashboard', path: '/student/dashboard', role: 'student' },
    { key: 'admin_dashboard', path: '/admin/dashboard', role: 'admin' },
    { key: 'student_ft', path: `/student/field-training/${SYNTH_OPP_ID}`, role: 'student' },
  ];
  const out = { measuredAt: new Date().toISOString(), note: 'Laboratory CDP/PerformanceObserver; not field INP', routes: {} };
  try {
    await waitForPreview(BASE);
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
    for (const route of routes) {
      const samples = [];
      for (let i = 0; i < 5; i += 1) {
        samples.push({ index: i, kind: i === 0 ? 'cold' : 'warm', ...(await measure(browser, route.path, route.role)) });
      }
      const pick = (k) => samples.map((s) => s[k]);
      out.routes[route.key] = {
        samples,
        median: {
          lcpMs: median(pick('lcpMs')),
          fcpMs: median(pick('fcpMs')),
          cls: median(pick('cls')),
          wallMs: median(pick('wallMs')),
          apiCount: median(pick('apiCount')),
          transferSizeSum: median(pick('transferSizeSum')),
          domNodes: median(pick('domNodes')),
          longTaskMs: median(pick('longTaskMs')),
        },
        variability: {
          lcpMs: { min: Math.min(...pick('lcpMs').filter(Number.isFinite)), max: Math.max(...pick('lcpMs').filter(Number.isFinite)) },
          cls: { min: Math.min(...pick('cls')), max: Math.max(...pick('cls')) },
        },
      };
    }
    await browser.close();
  } catch (err) {
    out.error = String(err?.stack || err);
  } finally {
    try {
      preview.kill('SIGTERM');
    } catch {
      /* */
    }
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ wrote: OUT, summary: Object.fromEntries(Object.entries(out.routes || {}).map(([k, v]) => [k, v.median])) }, null, 2));
}

main();
