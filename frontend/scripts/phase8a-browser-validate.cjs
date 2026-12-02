/**
 * Phase 8A — isolated browser validation (local only).
 * Measures LCP/CLS, network, screenshots across viewports/locales.
 * Mocks /api/*; blocks production hosts. Does not prove real auth persistence.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const FE_ROOT = path.join(__dirname, '..');
const OUT_ROOT = path.join(FE_ROOT, '../docs/refactoring/phase-08');
const SHOT_DIR = path.join(OUT_ROOT, 'screenshots');
const HAR_DIR = path.join(OUT_ROOT, 'har');
const MANIFEST_DIR = path.join(OUT_ROOT, 'manifests');
const PREVIEW_PORT = 4188;
const BASE = `http://127.0.0.1:${PREVIEW_PORT}`;
const SYNTH_OPP_ID = '00000000-0000-4000-8000-000000000101';

const VIEWPORTS = [
  { name: '375', width: 375, height: 812 },
  { name: '430', width: 430, height: 932 },
  { name: '768', width: 768, height: 1024 },
  { name: '1024', width: 1024, height: 768 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
];

const ROUTES = [
  { key: 'public_home', path: '/', role: null },
  { key: 'login', path: '/login', role: null },
  { key: 'register', path: '/register', role: null },
  { key: 'student_dashboard', path: '/student/dashboard', role: 'student' },
  { key: 'student_ft', path: `/student/field-training/${SYNTH_OPP_ID}`, role: 'student' },
  { key: 'admin_dashboard', path: '/admin/dashboard', role: 'admin' },
  {
    key: 'admin_ft_manage',
    path: `/admin/field-training/opportunities/${SYNTH_OPP_ID}/manage`,
    role: 'admin',
  },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForPreview(url, attempts = 60) {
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

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function envelope(data) {
  return { success: true, data, meta: { synthetic: true } };
}

function installApiMock(page, role) {
  const { adminUser, studentUser } = require('../tests/isolated-browser/fixtures/users.cjs');
  const user = role === 'student' ? studentUser : adminUser;
  const BLOCKED = /eprojecto\.com|neon\.tech|amazonaws\.com|battechno\.(com|net)/i;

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

    if (pathname.includes('/auth/me')) return respond({ user });
    if (pathname.includes('/auth/session')) return respond({ ok: true, idleMinutes: 30 });
    if (pathname.includes('/auth/mfa')) return respond({ enabled: false });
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
        summary: { applications: 1, sessions: 0 },
        students: [],
        tabs: [],
      });
    }
    if (pathname.includes('/field-training')) {
      return respond({
        opportunities: [{ id: SYNTH_OPP_ID, title: 'Synthetic Field Training Opportunity' }],
        items: [{ id: SYNTH_OPP_ID, title: 'Synthetic Field Training Opportunity' }],
      });
    }
    if (pathname.includes('/dashboard') || pathname.includes('/analytics')) {
      return respond({ cards: [], summary: {}, series: [] });
    }
    // Simulate transient upstream outage for one known path probe
    if (pathname.includes('/__probe_502')) return respond({ error: 'bad_gateway' }, 502);
    if (pathname.includes('/__probe_503')) return respond({ error: 'unavailable' }, 503);
    if (pathname.includes('/__probe_504')) return respond({ error: 'gateway_timeout' }, 504);
    return respond({});
  });

  return user;
}

async function measurePage(browser, route, viewport, locale, sampleIndex) {
  const page = await browser.newPage();
  await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
  await page.setRequestInterception(true);

  const network = [];
  let transferredBytes = 0;
  page.on('response', async (res) => {
    try {
      const req = res.request();
      const url = req.url();
      const headers = res.headers();
      const len = Number(headers['content-length'] || 0);
      if (Number.isFinite(len)) transferredBytes += len;
      network.push({
        url: url.slice(0, 240),
        method: req.method(),
        status: res.status(),
        resourceType: req.resourceType(),
        contentLength: len || null,
      });
    } catch {
      /* ignore */
    }
  });

  const user = installApiMock(page, route.role);
  if (route.role) {
    await page.evaluateOnNewDocument(
      (payload) => {
        const PREFIX = 'battechno_lms_';
        localStorage.setItem(`${PREFIX}auth_token`, JSON.stringify(payload.token));
        localStorage.setItem(`${PREFIX}auth_user`, JSON.stringify(payload.user));
        localStorage.setItem(`${PREFIX}tenant_scope`, JSON.stringify(null));
        localStorage.setItem(`${PREFIX}i18nextLng`, payload.lng);
      },
      { token: 'synth-isolated-token-not-for-production', user, lng: locale }
    );
  } else {
    await page.evaluateOnNewDocument((lng) => {
      localStorage.setItem('battechno_lms_i18nextLng', lng);
      localStorage.setItem('i18nextLng', lng);
    }, locale);
  }

  const navStart = Date.now();
  await page.goto(`${BASE}${route.path}`, { waitUntil: 'networkidle2', timeout: 45000 }).catch(async () => {
    await page.goto(`${BASE}${route.path}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  });
  await sleep(2500);

  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const paints = performance.getEntriesByType('paint');
    const lcpEntries = performance.getEntriesByType('largest-contentful-paint');
    const clsEntries = performance.getEntriesByType('layout-shift').filter((e) => !e.hadRecentInput);
    const resources = performance.getEntriesByType('resource');
    const longTasks = performance.getEntriesByType('longtask') || [];
    let cls = 0;
    for (const e of clsEntries) cls += e.value || 0;
    const lcp = lcpEntries.length ? lcpEntries[lcpEntries.length - 1].startTime : null;
    return {
      lcpMs: lcp,
      cls,
      fcpMs: paints.find((p) => p.name === 'first-contentful-paint')?.startTime ?? null,
      domContentLoadedMs: nav?.domContentLoadedEventEnd ?? null,
      loadEventMs: nav?.loadEventEnd ?? null,
      transferSizeSum: resources.reduce((a, r) => a + (r.transferSize || 0), 0),
      encodedBodySizeSum: resources.reduce((a, r) => a + (r.encodedBodySize || 0), 0),
      resourceCount: resources.length,
      longTaskCount: longTasks.length,
      longTaskDurationMs: longTasks.reduce((a, t) => a + (t.duration || 0), 0),
      domNodes: document.getElementsByTagName('*').length,
      dir: document.documentElement.getAttribute('dir') || document.body?.dir || null,
      lang: document.documentElement.lang || null,
      title: document.title || null,
      bodyLen: (document.body?.innerText || '').length,
    };
  });

  const cdp = await page.createCDPSession();
  let heap = null;
  try {
    const { usedSize, totalSize } = await cdp.send('Runtime.getHeapUsage');
    heap = { usedMb: +(usedSize / 1048576).toFixed(2), totalMb: +(totalSize / 1048576).toFixed(2) };
  } catch {
    heap = null;
  }

  const shotName = `${route.key}_${locale}_${viewport.name}_s${sampleIndex}.png`;
  const shotPath = path.join(SHOT_DIR, shotName);
  await page.screenshot({ path: shotPath, fullPage: false });

  const apiRequests = network.filter((n) => /\/api(\/|$)/.test(n.url));
  const wallMs = Date.now() - navStart;

  await page.close();
  return {
    route: route.key,
    path: route.path,
    role: route.role,
    locale,
    viewport: viewport.name,
    sampleIndex,
    wallMs,
    metrics,
    heap,
    apiRequestCount: apiRequests.length,
    totalNetworkEntries: network.length,
    transferredBytesHeaderSum: transferredBytes,
    screenshot: path.relative(OUT_ROOT, shotPath).replace(/\\/g, '/'),
    networkSample: network.slice(0, 80),
  };
}

async function main() {
  for (const d of [SHOT_DIR, HAR_DIR, MANIFEST_DIR]) {
    fs.mkdirSync(d, { recursive: true });
  }

  let puppeteer;
  try {
    puppeteer = require(path.join(FE_ROOT, '../backend/node_modules/puppeteer'));
  } catch (err) {
    console.error('BLOCKED: puppeteer unavailable', err.message);
    process.exit(2);
  }

  const preview = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    { cwd: FE_ROOT, stdio: 'pipe', shell: true }
  );

  const results = { measuredAt: new Date().toISOString(), samples: [], aggregates: {}, notes: [] };
  let exitCode = 0;

  try {
    await waitForPreview(BASE);
    const chromeCandidates = [
      process.env.PUPPETEER_EXECUTABLE_PATH,
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    ].filter(Boolean);
    const executablePath = chromeCandidates.find((p) => fs.existsSync(p));
    const browser = await puppeteer.launch({
      headless: true,
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    // Performance samples: cold+warm × 3 for key routes at 1440 / ar
    const perfRoutes = ROUTES.filter((r) =>
      ['public_home', 'student_dashboard', 'admin_dashboard', 'student_ft'].includes(r.key)
    );
    const vpPerf = VIEWPORTS.find((v) => v.name === '1440');
    for (const route of perfRoutes) {
      const lcpSamples = [];
      const clsSamples = [];
      const apiSamples = [];
      const wallSamples = [];
      for (let s = 0; s < 3; s += 1) {
        const cold = await measurePage(browser, route, vpPerf, 'ar', s);
        results.samples.push({ ...cold, navKind: 'cold' });
        // warm: immediate revisit
        const warm = await measurePage(browser, route, vpPerf, 'ar', s);
        results.samples.push({ ...warm, navKind: 'warm' });
        lcpSamples.push(cold.metrics.lcpMs, warm.metrics.lcpMs);
        clsSamples.push(cold.metrics.cls, warm.metrics.cls);
        apiSamples.push(cold.apiRequestCount, warm.apiRequestCount);
        wallSamples.push(cold.wallMs, warm.wallMs);
      }
      results.aggregates[route.key] = {
        lcpMs: {
          samples: lcpSamples.filter((x) => x != null),
          median: median(lcpSamples.filter((x) => x != null)),
          min: Math.min(...lcpSamples.filter((x) => x != null)),
          max: Math.max(...lcpSamples.filter((x) => x != null)),
        },
        cls: {
          samples: clsSamples,
          median: median(clsSamples),
          max: Math.max(...clsSamples),
        },
        apiRequestCount: {
          samples: apiSamples,
          median: median(apiSamples),
        },
        wallMs: {
          samples: wallSamples,
          median: median(wallSamples),
        },
      };
    }

    // Visual matrix: each route × locale × viewport (single sample)
    for (const locale of ['ar', 'en']) {
      for (const vp of VIEWPORTS) {
        for (const route of ROUTES) {
          const m = await measurePage(browser, route, vp, locale, 0);
          results.samples.push({ ...m, navKind: 'visual' });
          // Persist a compact HAR-like file per route/locale/viewport once
          if (vp.name === '1440' || vp.name === '375') {
            const harPath = path.join(HAR_DIR, `${route.key}_${locale}_${vp.name}.json`);
            fs.writeFileSync(
              harPath,
              JSON.stringify(
                {
                  log: {
                    version: '1.2',
                    creator: { name: 'phase8a-browser-validate', version: '1.0' },
                    entries: (m.networkSample || []).map((n) => ({
                      request: { method: n.method, url: n.url },
                      response: { status: n.status, content: { size: n.contentLength } },
                      _resourceType: n.resourceType,
                    })),
                  },
                  meta: {
                    route: route.key,
                    locale,
                    viewport: vp.name,
                    apiRequestCount: m.apiRequestCount,
                    lcpMs: m.metrics.lcpMs,
                    cls: m.metrics.cls,
                    transferSizeSum: m.metrics.transferSizeSum,
                    note: 'Sanitized synthetic mock-API trace; not production traffic',
                  },
                },
                null,
                2
              )
            );
          }
        }
      }
    }

    // 502/503/504 probe (mocked) — ensure page still alive
    const probePage = await browser.newPage();
    await probePage.setRequestInterception(true);
    installApiMock(probePage, 'admin');
    await probePage.goto(`${BASE}/admin/dashboard`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const probe = await probePage.evaluate(async () => {
      const statuses = {};
      for (const code of [502, 503, 504]) {
        try {
          const res = await fetch(`/api/__probe_${code}`);
          statuses[code] = res.status;
        } catch (e) {
          statuses[code] = String(e);
        }
      }
      return {
        statuses,
        stillHasBody: (document.body?.innerText || '').length > 10,
        href: location.href,
      };
    });
    results.outageProbe = probe;
    results.notes.push(
      'HTTP 502/503/504 simulated via mock API only; does not prove production upstream recovery'
    );
    await probePage.close();
    await browser.close();
  } catch (err) {
    console.error('PHASE8A_BROWSER_ERROR', err?.stack || err);
    results.error = String(err?.message || err);
    exitCode = 1;
  } finally {
    try {
      preview.kill('SIGTERM');
    } catch {
      /* ignore */
    }
  }

  const outPath = path.join(MANIFEST_DIR, 'browser-performance.json');
  fs.writeFileSync(outPath, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ wrote: outPath, sampleCount: results.samples.length, aggregates: results.aggregates, exitCode }, null, 2));
  process.exit(exitCode);
}

main();
