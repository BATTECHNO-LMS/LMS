/**
 * Reviewer portal browser walkthrough (isolated stack: Vite 127.0.0.1:5173 → API 127.0.0.1:4008).
 * Usage: node walkthrough.cjs <label> [email] [locale ar|en] [width] [routesCsv]
 * Writes screenshots + findings JSON to docs/reviewer-portal-audit/screenshots/<label>/ (no tokens/passwords).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', 'backend', 'node_modules', 'puppeteer'));

const APP = 'http://127.0.0.1:5173';
const [label = 'run', email = 'reviewer.a@synth-uni-a.test', locale = 'ar', widthArg = '1440', routesCsv] = process.argv.slice(2);
const width = Number(widthArg);
const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'state', 'reviewer-seed-manifest.json'), 'utf8'));
const OUT = path.join(__dirname, '..', '..', 'docs', 'reviewer-portal-audit', 'screenshots', label);
fs.mkdirSync(OUT, { recursive: true });

const DEFAULT_ROUTES = [
  ['dashboard', '/reviewer/dashboard'],
  ['university-reports', '/reviewer/university-reports'],
  ['certificates', '/reviewer/certificates'],
  ['ft-hub', '/reviewer/field-training/reports'],
  ['ft-students', '/reviewer/field-training/reports/students'],
  ['ft-university', '/reviewer/field-training/reports/university'],
  ['ft-evaluations', '/reviewer/field-training/reports/evaluations'],
  ['ft-student-report', `/reviewer/field-training/reports/student/${seed.applications.a2o1}`],
  ['ft-student-report-forbidden', `/reviewer/field-training/reports/student/${seed.applications.a3o1}`],
  ['ft-opportunities', '/reviewer/field-training/opportunities'],
  ['ft-opportunity-o1', `/reviewer/field-training/opportunities/${seed.opportunities.O1}`],
  ['ft-opportunity-o2', `/reviewer/field-training/opportunities/${seed.opportunities.O2}`],
  ['academic-opportunities', '/academic/field-training/opportunities'],
  ['academic-opportunity-o1', `/academic/field-training/opportunities/${seed.opportunities.O1}`],
  ['user-guide', '/reviewer/user-guide'],
  ['notifications', '/reviewer/notifications'],
  ['enrollment-requests-legacy', '/reviewer/enrollment-requests'],
];

const RAW_PATTERNS = [
  ['uuid', /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i],
  ['undefined', /\bundefined\b/],
  ['NaN', /\bNaN\b/],
  ['null-text', /(^|\s)null(\s|$)/],
  ['object', /\[object Object\]/],
  ['mojibake', /Ø|Ù|Ã/],
  [
    'raw-enum',
    /\b(in_training|pre_assessment_\w+|post_assessment_\w+|task_pending|task_submitted|ready_for_training|eligible_for_completion|not_generated|missing_file|fidelity_unverified|needs_review|not_issued|onsite|hybrid)\b/,
  ],
  ['i18n-key', /\b(dashboard|fieldTrainingReports|navigation|common|reviewer)\.[a-z][\w]*\.[a-z][\w.]*/],
];

async function main() {
  const routes = routesCsv
    ? DEFAULT_ROUTES.filter(([name]) => routesCsv.split(',').includes(name))
    : DEFAULT_ROUTES;
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
  const consoleErrors = [];
  const failed = [];
  let currentRoute = 'login';
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push({ route: currentRoute, text: msg.text().slice(0, 300) });
  });
  page.on('pageerror', (err) => consoleErrors.push({ route: currentRoute, text: `PAGEERROR ${String(err.message).slice(0, 300)}` }));
  const requestCounts = {};
  page.on('response', (res) => {
    const url = res.url();
    if (!url.includes('/api/v1/')) return;
    const key = `${currentRoute} ${res.request().method()} ${url.replace(/^.*\/api\/v1/, '').split('?')[0]}`;
    requestCounts[key] = (requestCounts[key] || 0) + 1;
    if (res.status() >= 400) failed.push({ route: currentRoute, status: res.status(), url: url.replace(/^.*\/api\/v1/, '') });
  });

  await page.goto(`${APP}/login/reviewer`, { waitUntil: 'networkidle2' });
  await page.evaluate((lng) => localStorage.setItem('battechno_lms_locale', JSON.stringify(lng)), locale);
  await page.reload({ waitUntil: 'networkidle2' });
  await page.type('#email', email);
  await page.type('#password', 'Phase8b!SyntheticPass1');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => null), page.click('button[type="submit"]')]);

  const results = [];
  for (const [name, route] of routes) {
    currentRoute = name;
    await page.goto(`${APP}${route}`, { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1200));
    const info = await page.evaluate(() => {
      const main = document.querySelector('main') || document.body;
      return {
        url: location.pathname,
        dir: document.documentElement.dir,
        lang: document.documentElement.lang,
        text: main.innerText,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
        h1: document.querySelector('h1')?.innerText || null,
      };
    });
    const findings = [];
    for (const [kind, re] of RAW_PATTERNS) {
      const m = info.text.match(re);
      if (m) findings.push({ kind, sample: info.text.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' ') });
    }
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
    results.push({ name, route, finalUrl: info.url, dir: info.dir, lang: info.lang, h1: info.h1, overflowX: info.overflowX, findings });
  }

  // Logout → session must be gone
  currentRoute = 'logout';
  await page.evaluate(() => {
    localStorage.removeItem('battechno_lms_auth_token');
    localStorage.removeItem('battechno_lms_auth_user');
  });
  await page.goto(`${APP}/reviewer/dashboard`, { waitUntil: 'networkidle2' });
  results.push({ name: 'after-logout', finalUrl: await page.evaluate(() => location.pathname) });

  await browser.close();
  const report = { label, email, locale, width, results, consoleErrors, failed, requestCounts };
  fs.writeFileSync(path.join(OUT, 'findings.json'), JSON.stringify(report, null, 2));
  for (const r of results) {
    console.log(
      `${r.name.padEnd(30)} ${String(r.finalUrl).padEnd(60)} ${r.dir || ''} ${r.overflowX ? 'OVERFLOW' : ''} ${
        (r.findings || []).map((f) => `[${f.kind}: ${f.sample}]`).join(' ')
      }`
    );
  }
  console.log('consoleErrors', JSON.stringify(consoleErrors.slice(0, 15), null, 1));
  console.log('failed', JSON.stringify(failed, null, 1));
  const dup = Object.entries(requestCounts).filter(([, n]) => n > 1);
  console.log('duplicateRequests', JSON.stringify(dup));
}

main().catch((e) => {
  console.error('WALKTHROUGH_FAILED', e.message);
  process.exit(1);
});
