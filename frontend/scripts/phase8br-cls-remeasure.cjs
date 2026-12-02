/**
 * Phase 8B-R — student dashboard CLS remasure (P8A-CLS-001).
 * Uses equivalent laboratory method to Phase 8A (buffered PerformanceObserver).
 * Mock API for layout stability isolation of CLS fix; separate from real-API NET.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const FE_ROOT = path.join(__dirname, '..');
const OUT = path.join(
  FE_ROOT,
  '../docs/refactoring/phase-08b-remediation/manifests/cls-remeasure.json'
);
const PREVIEW_PORT = 4191;
const BASE = `http://127.0.0.1:${PREVIEW_PORT}`;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
function median(arr) {
  const s = [...arr].filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
async function waitForPreview(url, attempts = 80) {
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

async function measure(browser, locale, viewport) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.setRequestInterception(true);
  const { studentUser } = require('../tests/isolated-browser/fixtures/users.cjs');
  let apiCount = 0;
  const resources = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/eprojecto\.com|neon\.tech|amazonaws\.com/i.test(url)) return req.abort('blockedbyclient');
    if (!/\/api(\/|$)/.test(url)) return req.continue();
    apiCount += 1;
    let pathname = '/';
    try {
      pathname = new URL(url).pathname;
    } catch {
      return req.abort('failed');
    }
    const respond = (data) =>
      req.respond({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(envelope(data)),
      });
    if (pathname.includes('/auth/me')) return respond({ user: studentUser });
    if (pathname.includes('/auth/session')) return respond({ ok: true, idleMinutes: 30 });
    if (pathname.includes('/notifications') || pathname.includes('/unread'))
      return respond({ count: 0, items: [] });
    if (pathname.includes('/dashboard')) {
      return respond({
        cards: [
          { id: '1', title: 'ساعات', value: 12 },
          { id: '2', title: 'حضور', value: 80 },
          { id: '3', title: 'مهام', value: 2 },
          { id: '4', title: 'تقييم', value: 0 },
        ],
        summary: { completed_hours: 12, attendance_pct: 80 },
        announcements: [{ id: 'a1', title: 'إعلان اصطناعي' }],
        fieldTraining: { status: 'in_training', progress: 40 },
      });
    }
    if (pathname.includes('/field-training')) return respond({ items: [], opportunities: [] });
    return respond({});
  });

  await page.evaluateOnNewDocument(
    (payload) => {
      window.__p8brVitals = { lcp: null, cls: 0, shifts: [] };
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const last = entries[entries.length - 1];
          if (last) window.__p8brVitals.lcp = last.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      } catch {
        /* */
      }
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (!e.hadRecentInput) {
              window.__p8brVitals.cls += e.value || 0;
              window.__p8brVitals.shifts.push({
                value: e.value,
                sources: (e.sources || []).slice(0, 3).map((s) => ({
                  node: s.node ? `${s.node.tagName || ''}.${s.node.className || ''}` : null,
                })),
              });
            }
          }
        }).observe({ type: 'layout-shift', buffered: true });
      } catch {
        /* */
      }
      const PREFIX = 'battechno_lms_';
      localStorage.setItem(`${PREFIX}auth_token`, JSON.stringify(payload.token));
      localStorage.setItem(`${PREFIX}auth_user`, JSON.stringify(payload.user));
      localStorage.setItem(`${PREFIX}i18nextLng`, payload.locale);
      document.documentElement.setAttribute('dir', payload.locale === 'ar' ? 'rtl' : 'ltr');
      document.documentElement.setAttribute('lang', payload.locale);
    },
    { token: 'synth-isolated-token-not-for-production', user: studentUser, locale }
  );

  await page.goto(`${BASE}/student/dashboard`, { waitUntil: 'networkidle2', timeout: 45000 }).catch(
    async () => {
      await page.goto(`${BASE}/student/dashboard`, {
        waitUntil: 'domcontentloaded',
        timeout: 45000,
      });
    }
  );
  await sleep(3500);
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  const vitals = await page.evaluate(() => {
    const paints = performance.getEntriesByType('paint');
    const v = window.__p8brVitals || {};
    return {
      lcpMs: v.lcp,
      cls: v.cls,
      shifts: v.shifts || [],
      fcpMs: paints.find((p) => p.name === 'first-contentful-paint')?.startTime ?? null,
      domNodes: document.getElementsByTagName('*').length,
      skeletonPresent: Boolean(document.querySelector('[class*="skeleton"], [data-skeleton]')),
    };
  });
  const shotPath = path.join(
    path.dirname(OUT),
    `cls-student-dashboard-${locale}-${viewport.width}x${viewport.height}.png`
  );
  await page.screenshot({ path: shotPath, fullPage: false });
  await page.close();
  return { ...vitals, apiCount, screenshot: path.basename(shotPath) };
}

async function main() {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const puppeteer = require(path.join(FE_ROOT, '../backend/node_modules/puppeteer'));
  const preview = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    { cwd: FE_ROOT, stdio: 'pipe', shell: true }
  );
  const out = {
    measuredAt: new Date().toISOString(),
    issue: 'P8A-CLS-001',
    beforeMedianCls: 0.209,
    targetMedianCls: 0.1,
    method: 'buffered PerformanceObserver; mock API; 5 samples desktop AR',
    note: 'Laboratory only; not field INP; not production Neon',
    samples: [],
    variants: [],
  };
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

    for (let i = 0; i < 5; i += 1) {
      const sample = await measure(browser, 'ar', { width: 1440, height: 900 });
      out.samples.push({ index: i, kind: i === 0 ? 'cold' : 'warm', ...sample });
    }
    out.medianCls = median(out.samples.map((s) => s.cls));
    out.medianLcpMs = median(out.samples.map((s) => s.lcpMs));
    out.medianApiCount = median(out.samples.map((s) => s.apiCount));
    out.passTarget = out.medianCls != null && out.medianCls <= 0.1;

    // Variant matrix (single sample each): EN LTR, mobile AR
    out.variants.push({
      name: 'desktop_en_ltr',
      ...(await measure(browser, 'en', { width: 1440, height: 900 })),
    });
    out.variants.push({
      name: 'mobile_ar_rtl',
      ...(await measure(browser, 'ar', { width: 390, height: 844 })),
    });

    await browser.close();
  } catch (err) {
    out.error = String(err?.stack || err).slice(0, 3000);
  } finally {
    try {
      preview.kill();
    } catch {
      /* */
    }
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log(
    JSON.stringify(
      {
        wrote: OUT,
        medianCls: out.medianCls,
        before: out.beforeMedianCls,
        passTarget: out.passTarget,
        error: out.error || null,
      },
      null,
      2
    )
  );
  if (out.error) process.exitCode = 1;
}

main();
