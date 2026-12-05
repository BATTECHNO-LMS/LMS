/**
 * Summarize walkthrough findings, separating the known isolated-DB CMS schema gap
 * (popups / announcements / onboarding / help 500s) from application defects.
 * Usage: node summarize-findings.cjs <label> [label...]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ENV_GAP = /^\/(popups|announcements|onboarding|help)\b/;

for (const label of process.argv.slice(2)) {
  const file = path.join(__dirname, '..', '..', 'docs', 'reviewer-portal-audit', 'screenshots', label, 'findings.json');
  const r = JSON.parse(fs.readFileSync(file, 'utf8'));
  console.log(`\n=== ${label} (${r.email}, ${r.locale}, ${r.width}px)`);
  for (const x of r.results) {
    const f = (x.findings || []).map((k) => `[${k.kind}: ${k.sample}]`).join(' ');
    console.log(`${x.name.padEnd(28)} ${String(x.finalUrl).padEnd(58)} ${x.dir || ''} ${x.overflowX ? 'OVERFLOW' : ''} ${f}`);
  }
  const failed = r.failed.filter((x) => !ENV_GAP.test(x.url));
  const envGap = r.failed.length - failed.length;
  console.log(`failed (app): ${JSON.stringify(failed)}`);
  console.log(`failed (env CMS schema gap): ${envGap}`);
  const errs = r.consoleErrors.filter((e) => !/500|Internal Server Error/.test(e.text));
  console.log(`console errors (non-500): ${JSON.stringify(errs)}`);
  const dups = Object.entries(r.requestCounts).filter(([k, n]) => n > 1 && !ENV_GAP.test(k.split(' ').pop()) && !k.includes(' OPTIONS '));
  console.log(`duplicate app requests: ${JSON.stringify(dups)}`);
}
