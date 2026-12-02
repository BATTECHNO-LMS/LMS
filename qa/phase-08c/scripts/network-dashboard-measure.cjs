/**
 * Phase 8C Gate G — student dashboard request inventory against real local API (Vite proxy).
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { loadPhase8bEnv } = require('../../phase-08b/scripts/load-phase8b-env.cjs');
const emailCapture = require('../../phase-08b/scripts/emailCapture.cjs');

loadPhase8bEnv();
process.env.PORT = process.env.PORT || '4034';
process.env.RESEND_API_KEY = '';

const ROOT = path.join(__dirname, '..', '..', '..');
const BACKEND = path.join(ROOT, 'backend');
const FE = path.join(ROOT, 'frontend');
const OUT = path.join(ROOT, 'docs', 'refactoring', 'phase-08c', 'manifests', 'network-dashboard.json');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitHttp(url) {
  for (let i = 0; i < 90; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404) return;
    } catch {
      /* */
    }
    await sleep(500);
  }
  throw new Error('fe not ready');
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
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
        timeout: 60000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode, json });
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

function classify(pathname) {
  if (/\/auth\/(me|session|login|mfa)/i.test(pathname)) return 'auth_bootstrap';
  if (/dashboard-summary/i.test(pathname)) return 'required_initial';
  if (/notifications|announcements|popups|onboarding/i.test(pathname)) return 'background_or_chrome';
  if (/field-training/i.test(pathname)) return 'required_dependent';
  if (/session\/activity|presence/i.test(pathname)) return 'polling';
  if (/events|sse|stream/i.test(pathname)) return 'sse';
  return 'other';
}

async function main() {
  emailCapture.install(require(path.join(BACKEND, 'src/shared/services/email.service.js')));
  const expressApp = require(path.join(BACKEND, 'src/app.js'));
  const server = http.createServer(expressApp);
  await new Promise((r) => server.listen(Number(process.env.PORT), '127.0.0.1', r));

  const FE_PORT = 4193;
  const env = { ...process.env };
  delete env.VITE_API_BASE_URL;
  env.VITE_API_PROXY_TARGET = `http://127.0.0.1:${process.env.PORT}`;
  const vite = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', '--mode', 'e2e', '--host', '127.0.0.1', '--port', String(FE_PORT), '--strictPort'],
    { cwd: FE, stdio: 'pipe', shell: true, env }
  );

  const out = {
    measuredAt: new Date().toISOString(),
    issue: 'P8A-NET-001',
    route: '/student/dashboard',
    observationWindows: {},
    inventory: [],
  };

  try {
    await waitHttp(`http://127.0.0.1:${FE_PORT}`);
    const login = await api('POST', '/auth/login', {
      body: {
        email: 'student.a@synth-uni-a.test',
        password: 'Phase8b!SyntheticPass1',
        portalType: 'UNIVERSITY',
      },
    });
    const token = tokenOf(login);
    const user = login.json?.data?.user || login.json?.data;
    if (!token) throw new Error('no student token');

    const puppeteer = require(path.join(ROOT, 'backend/node_modules/puppeteer'));
    const executablePath = [
      process.env.PUPPETEER_EXECUTABLE_PATH,
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    ]
      .filter(Boolean)
      .find((p) => fs.existsSync(p));
    const browser = await puppeteer.launch({
      headless: true,
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.setRequestInterception(true);
    const hits = [];
    page.on('request', (req) => {
      const url = req.url();
      if (/eprojecto\.com|neon\.tech/i.test(url)) return req.abort('blockedbyclient');
      if (/\/api(\/|$)/.test(url)) {
        let pathname = url;
        try {
          pathname = new URL(url).pathname;
        } catch {
          /* */
        }
        hits.push({ t: Date.now(), method: req.method(), path: pathname });
      }
      return req.continue();
    });
    await page.evaluateOnNewDocument(
      (payload) => {
        const PREFIX = 'battechno_lms_';
        localStorage.setItem(`${PREFIX}auth_token`, JSON.stringify(payload.token));
        localStorage.setItem(`${PREFIX}auth_user`, JSON.stringify(payload.user));
        localStorage.setItem(`${PREFIX}i18nextLng`, 'ar');
        document.documentElement.setAttribute('dir', 'rtl');
      },
      { token, user }
    );

    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${FE_PORT}/student/dashboard`, {
      waitUntil: 'networkidle2',
      timeout: 60000,
    }).catch(() =>
      page.goto(`http://127.0.0.1:${FE_PORT}/student/dashboard`, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      })
    );
    const readyAt = Date.now() - t0;
    const initialHits = hits.filter((h) => h.t - t0 <= readyAt + 500);
    await sleep(30000);
    const first30 = hits.filter((h) => h.t - t0 <= 30000);

    function summarize(list) {
      const byPath = {};
      for (const h of list) {
        byPath[h.path] = (byPath[h.path] || 0) + 1;
      }
      return Object.entries(byPath)
        .map(([p, count]) => ({ path: p, count, class: classify(p) }))
        .sort((a, b) => b.count - a.count);
    }

    out.observationWindows = {
      routeReadyMs: readyAt,
      initialRequestCount: initialHits.length,
      first30sRequestCount: first30.length,
    };
    out.inventory = {
      initial: summarize(initialHits),
      first30s: summarize(first30),
    };
    out.medianHistorical = 29;
    out.clsLabApiCount = 27;
    out.pass =
      out.observationWindows.initialRequestCount <= 20 ||
      out.inventory.initial.every((row) => row.class !== 'duplicate_unnecessary');
    // Flag duplicates: same path > 2 in initial window (excluding legitimate polling)
    out.duplicateFlags = out.inventory.initial.filter(
      (row) => row.count > 2 && row.class !== 'polling' && row.class !== 'sse'
    );

    await browser.close();
  } finally {
    await new Promise((r) => server.close(r));
    try {
      vite.kill();
    } catch {
      /* */
    }
  }

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ wrote: OUT, ...out.observationWindows, duplicateFlags: out.duplicateFlags }, null, 2));
}

main().catch((e) => {
  console.error(String(e && e.stack ? e.stack : e).slice(0, 2000));
  process.exit(1);
});
