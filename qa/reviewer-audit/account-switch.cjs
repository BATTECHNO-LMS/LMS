/**
 * Same-browser account switch: reviewer A1 -> UI logout -> reviewer B.
 * Samples page text repeatedly after B logs in to catch any cached A data.
 * Isolated stack only (Vite 5173 -> API 4008).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', 'backend', 'node_modules', 'puppeteer'));

const APP = 'http://127.0.0.1:5173';
const PASSWORD = 'Phase8b!SyntheticPass1';
const OUT = path.join(__dirname, '..', '..', 'docs', 'reviewer-portal-audit', 'screenshots', 'account-switch');
fs.mkdirSync(OUT, { recursive: true });
// Reviewer-A-only data: University A student names, University A name, A email domain.
// (Opportunity track labels such as «تخصص اصطناعي أ» are shared opportunity metadata, not tenant data.)
const A_MARKERS = /(طالب اصطناعي|طالبة اصطناعية) أ|جامعة اصطناعية أ|synth-uni-a/;

async function login(page, email) {
  await page.goto(`${APP}/login/reviewer`, { waitUntil: 'networkidle2' });
  await page.type('#email', email);
  await page.type('#password', PASSWORD);
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => null), page.click('button[type="submit"]')]);
}

async function text(page) {
  return page.evaluate(() => (document.querySelector('main') || document.body).innerText);
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const result = {};

  await login(page, 'reviewer.a@synth-uni-a.test');
  await page.goto(`${APP}/reviewer/field-training/reports`, { waitUntil: 'networkidle2' });
  result.aSeesOwnData = A_MARKERS.test(await text(page));
  await page.screenshot({ path: path.join(OUT, '1-reviewer-a-hub.png'), fullPage: true });

  await page.click('.user-dropdown__trigger');
  await page.waitForSelector('button.user-dropdown__logout');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => null), page.click('button.user-dropdown__logout')]);
  result.afterLogoutUrl = await page.evaluate(() => location.pathname);
  result.tokenAfterLogout = await page.evaluate(() => Boolean(localStorage.getItem('battechno_lms_auth_token')));

  await login(page, 'reviewer.b@synth-uni-b.test');
  const samples = [];
  await page.goto(`${APP}/reviewer/field-training/reports`, { waitUntil: 'domcontentloaded' });
  const hits = [];
  const sample = async (where) => {
    const body = await text(page);
    const m = body.match(A_MARKERS);
    samples.push(Boolean(m));
    if (m) hits.push({ where, url: await page.evaluate(() => location.pathname), context: body.slice(Math.max(0, m.index - 60), m.index + 40).replace(/\s+/g, ' ') });
  };
  result.bUser = await page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('battechno_lms_auth_user') || 'null')?.email || null; } catch { return null; }
  });
  for (let i = 0; i < 12; i += 1) {
    await sample(`hub-t${i}`);
    await new Promise((r) => setTimeout(r, 150));
  }
  await page.waitForNetworkIdle().catch(() => null);
  for (const route of ['/reviewer/dashboard', '/reviewer/field-training/reports/students', '/reviewer/field-training/reports/evaluations']) {
    await page.goto(`${APP}${route}`, { waitUntil: 'networkidle2' });
    await sample(route);
  }
  result.hits = hits.slice(0, 6);
  await page.screenshot({ path: path.join(OUT, '2-reviewer-b-after-switch.png'), fullPage: true });
  result.bSamplesWithAData = samples.filter(Boolean).length;
  result.bSampleCount = samples.length;

  await browser.close();
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
})();
